
import admin from "firebase-admin";

const {
  FIREBASE_PROJECT_ID,
  FIREBASE_CLIENT_EMAIL,
  FIREBASE_PRIVATE_KEY,
  OPENAI_API_KEY
} = process.env;

let db;
let auth;

function getFirebase() {
  if (db && auth) return { db, auth };

  if (
    !FIREBASE_PROJECT_ID ||
    !FIREBASE_CLIENT_EMAIL ||
    !FIREBASE_PRIVATE_KEY
  ) {
    throw new Error("Firebase server credentials are not configured.");
  }

  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: FIREBASE_PROJECT_ID,
        clientEmail: FIREBASE_CLIENT_EMAIL,
        privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n")
      })
    });
  }

  db = admin.firestore();
  auth = admin.auth();

  return { db, auth };
}

function reply(statusCode, data) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Allow-Methods": "POST, OPTIONS"
    },
    body: JSON.stringify(data)
  };
}

async function moderateListing(listing) {
  const input = [
    {
      type: "text",
      text: [
        listing.title || "",
        listing.description || "",
        listing.category || ""
      ].join("\n")
    }
  ];

  // Only send images hosted on SUNNET's ImageKit account.
  try {
    const image = new URL(listing.imageUrl || "");

    if (
      image.protocol === "https:" &&
      image.hostname === "ik.imagekit.io"
    ) {
      input.push({
        type: "image_url",
        image_url: { url: image.href }
      });
    }
  } catch {
    // An invalid or missing image will be handled by the review model.
  }

  const response = await fetch(
    "https://api.openai.com/v1/moderations",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "omni-moderation-latest",
        input
      })
    }
  );

  if (!response.ok) {
    throw new Error("Content moderation service failed.");
  }

  const result = await response.json();

  return Boolean(result.results?.[0]?.flagged);
}

async function reviewWithAI(listing, moderationFlagged) {
  const schema = {
    type: "object",
    properties: {
      decision: {
        type: "string",
        enum: ["approve", "review"]
      },
      confidence: {
        type: "number"
      },
      reason: {
        type: "string"
      }
    },
    required: ["decision", "confidence", "reason"],
    additionalProperties: false
  };

  const response = await fetch(
    "https://api.openai.com/v1/responses",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        instructions: [
          "You are SUNNET's product listing review assistant.",
          "Review marketplace listing quality and policy compliance.",
          "Approve only clearly acceptable, complete listings.",
          "Flag unclear, suspicious, misleading or potentially prohibited listings for a human.",
          "Do not claim to verify ownership, authenticity, seller identity or product safety.",
          "Do not assume a price is fraudulent just because it is unusually low.",
          "If an image is missing, unclear or not relevant, request human review.",
          "Never reject a listing. Use review when uncertain.",
          "Keep the reason short and specific."
        ].join(" "),
        input: JSON.stringify({
          listing: {
            title: listing.title,
            description: listing.description,
            category: listing.category,
            price: listing.price,
            hasImage: Boolean(listing.imageUrl)
          },
          moderationFlagged
        }),
        text: {
          format: {
            type: "json_schema",
            name: "sunnet_listing_review",
            strict: true,
            schema
          }
        }
      })
    }
  );

  if (!response.ok) {
    throw new Error("AI product review failed.");
  }

  const result = await response.json();

  const outputText =
    result.output
      ?.flatMap(item => item.content || [])
      .find(item => item.type === "output_text")
      ?.text;

  if (!outputText) {
    throw new Error("AI returned no review result.");
  }

  return JSON.parse(outputText);
}

export const handler = async event => {
  if (event.httpMethod === "OPTIONS") {
    return reply(200, { success: true });
  }

  if (event.httpMethod !== "POST") {
    return reply(405, { error: "Method not allowed." });
  }

  try {
    if (!OPENAI_API_KEY) {
      throw new Error("OpenAI API key is not configured.");
    }

    const token = event.headers.authorization || "";

    if (!token.startsWith("Bearer ")) {
      return reply(401, { error: "Please sign in first." });
    }

    const { db, auth } = getFirebase();

    const decoded = await auth.verifyIdToken(
      token.substring(7)
    );

    const body = JSON.parse(event.body || "{}");
    const listingId = body.listingId;

    if (
      typeof listingId !== "string" ||
      !/^[a-zA-Z0-9_-]{1,150}$/.test(listingId)
    ) {
      return reply(400, { error: "Invalid listing ID." });
    }

    const listingRef = db.collection("listings").doc(listingId);
    const listingDoc = await listingRef.get();

    if (!listingDoc.exists) {
      return reply(404, { error: "Listing not found." });
    }

    const listing = listingDoc.data();

    if (listing.ownerId !== decoded.uid) {
      return reply(403, { error: "You do not own this listing." });
    }

    if (listing.status !== "pending") {
      return reply(409, {
        error: "This listing is not awaiting review."
      });
    }

    if (listing.aiReviewedAt) {
      return reply(409, {
        error: "This listing has already been reviewed."
      });
    }

    const complete =
      typeof listing.title === "string" &&
      listing.title.trim().length > 0 &&
      listing.title.length <= 120 &&
      typeof listing.description === "string" &&
      listing.description.trim().length > 0 &&
      typeof listing.category === "string" &&
      listing.category.trim().length > 0 &&
      typeof listing.price === "number" &&
      Number.isFinite(listing.price) &&
      listing.price >= 0 &&
      typeof listing.imageUrl === "string" &&
      listing.imageUrl.trim().length > 0;

    if (!complete) {
      await listingRef.update({
        aiDecision: "review",
        aiReason: "Some required product information is missing.",
        aiConfidence: 1,
        reviewStatus: "needs_admin",
        aiReviewedAt: admin.firestore.FieldValue.serverTimestamp()
      });

      return reply(200, {
        success: true,
        decision: "review",
        message: "Your listing needs admin review."
      });
    }

    const moderationFlagged = await moderateListing(listing);

    const aiResult = await reviewWithAI(
      listing,
      moderationFlagged
    );

    const canApprove =
      !moderationFlagged &&
      aiResult.decision === "approve" &&
      Number(aiResult.confidence) >= 0.92;

    const finalStatus = canApprove ? "approved" : "pending";

    await listingRef.update({
      status: finalStatus,
      aiDecision: canApprove ? "approved" : "review",
      aiReason: moderationFlagged
        ? "Content moderation flagged this listing. Admin review is required."
        : String(aiResult.reason || "Admin review required.").slice(0, 500),
      aiConfidence: Math.max(
        0,
        Math.min(1, Number(aiResult.confidence) || 0)
      ),
      reviewStatus: canApprove ? "approved" : "needs_admin",
      moderationFlagged,
      aiReviewedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    return reply(200, {
      success: true,
      decision: canApprove ? "approved" : "review",
      message: canApprove
        ? "Your product has been approved."
        : "Your product has been sent for admin review."
    });

  } catch (error) {
    console.error("SUNNET AI review error:", error);

    return reply(500, {
      error: "AI review could not be completed. Your listing remains pending."
    });
  }
};
