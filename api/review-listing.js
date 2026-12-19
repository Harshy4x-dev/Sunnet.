import admin from "firebase-admin";

const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY, OPENAI_API_KEY, SUNNET_ADMIN_UID } = process.env;

function firebase() {
  if (!admin.apps.length) {
    if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) {
      throw new Error("Firebase Admin credentials are not configured.");
    }
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: FIREBASE_PROJECT_ID,
        clientEmail: FIREBASE_CLIENT_EMAIL,
        privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n")
      })
    });
  }
  return { db: admin.firestore(), auth: admin.auth() };
}

function send(res, status, body) {
  return res.status(status).json(body);
}

async function moderate(listing) {
  const input = [{
    type: "text",
    text: [listing.title, listing.description, listing.category].join("\n")
  }];
  try {
    const image = new URL(listing.imageUrl);
    if (image.protocol === "https:" && image.hostname === "ik.imagekit.io") {
      input.push({ type: "image_url", image_url: { url: image.href } });
    }
  } catch {}
  const response = await fetch("https://api.openai.com/v1/moderations", {
    method: "POST",
    headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "omni-moderation-latest", input })
  });
  if (!response.ok) throw new Error("Moderation service unavailable.");
  const result = await response.json();
  return Boolean(result.results?.[0]?.flagged);
}

async function assess(listing, moderationFlagged) {
  const schema = {
    type: "object",
    properties: {
      decision: { type: "string", enum: ["approve", "review"] },
      confidence: { type: "number" },
      reason: { type: "string" }
    },
    required: ["decision", "confidence", "reason"],
    additionalProperties: false
  };
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gpt-4.1-mini",
      instructions: "You review SUNNET marketplace listings. Approve only clearly acceptable and complete listings. Flag unclear, suspicious, misleading or potentially prohibited listings for human review. Never claim to verify ownership, authenticity, seller identity or product safety. Never reject; use review when uncertain. Keep the reason short.",
      input: JSON.stringify({
        listing: {
          title: listing.title, description: listing.description,
          category: listing.category, price: listing.price,
          hasImage: Boolean(listing.imageUrl)
        },
        moderationFlagged
      }),
      text: { format: { type: "json_schema", name: "sunnet_listing_review", strict: true, schema } }
    })
  });
  if (!response.ok) throw new Error("AI listing assessment failed.");
  const result = await response.json();
  const output = result.output?.flatMap(x => x.content || []).find(x => x.type === "output_text")?.text;
  if (!output) throw new Error("AI returned no assessment.");
  return JSON.parse(output);
}

export default async function handler(req, res) {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed." });
  try {
    if (!OPENAI_API_KEY) return send(res, 503, { error: "AI review is not configured." });
    const header = req.headers.authorization || "";
    if (!header.startsWith("Bearer ")) return send(res, 401, { error: "Please sign in first." });

    const { db, auth } = firebase();
    const decoded = await auth.verifyIdToken(header.slice(7));
    if (SUNNET_ADMIN_UID && decoded.uid !== SUNNET_ADMIN_UID) {
      // Sellers may request review only for their own pending listing.
    }
    const { listingId } = req.body || {};
    if (typeof listingId !== "string" || !/^[A-Za-z0-9_-]{1,150}$/.test(listingId)) {
      return send(res, 400, { error: "Invalid listing ID." });
    }

    const ref = db.collection("listings").doc(listingId);
    const snap = await ref.get();
    if (!snap.exists) return send(res, 404, { error: "Listing not found." });
    const listing = snap.data();
    if (listing.ownerId !== decoded.uid) return send(res, 403, { error: "You do not own this listing." });
    if (listing.status !== "pending" || listing.aiReviewedAt) {
      return send(res, 409, { error: "This listing is not awaiting its first review." });
    }

    const complete =
      typeof listing.title === "string" && listing.title.trim().length > 0 && listing.title.length <= 120 &&
      typeof listing.description === "string" && listing.description.trim().length > 0 && listing.description.length <= 2000 &&
      typeof listing.category === "string" && listing.category.trim().length > 0 &&
      typeof listing.price === "number" && Number.isFinite(listing.price) && listing.price > 0 &&
      typeof listing.imageUrl === "string" && listing.imageUrl.startsWith("https://ik.imagekit.io/") &&
      typeof listing.location === "string" && listing.location.trim().length > 0;

    if (!complete) {
      await ref.update({
        aiDecision: "review",
        aiReason: "Some required details are missing or invalid.",
        aiConfidence: 1,
        reviewStatus: "needs_admin",
        aiReviewedAt: admin.firestore.FieldValue.serverTimestamp()
      });
      return send(res, 200, { success: true, decision: "review", message: "Your listing needs admin review." });
    }

    const flagged = await moderate(listing);
    const result = await assess(listing, flagged);
    const approved = !flagged && result.decision === "approve" && Number(result.confidence) >= 0.92;

    await ref.update({
      status: approved ? "approved" : "pending",
      aiDecision: approved ? "approved" : "review",
      aiReason: flagged ? "Content moderation flagged this listing. Admin review is required." : String(result.reason || "Admin review required.").slice(0, 500),
      aiConfidence: Math.max(0, Math.min(1, Number(result.confidence) || 0)),
      reviewStatus: approved ? "approved" : "needs_admin",
      moderationFlagged: flagged,
      aiReviewedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    return send(res, 200, {
      success: true,
      decision: approved ? "approved" : "review",
      message: approved ? "Your product has been approved." : "Your product has been sent for admin review."
    });
  } catch (error) {
    console.error("SUNNET listing review:", error);
    return send(res, 500, { error: "AI review could not be completed. Your listing remains pending." });
  }
}
