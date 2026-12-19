import admin from "firebase-admin";

function getServices() {
  if (!admin.apps.length) {
    const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } = process.env;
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
  return { auth: admin.auth(), db: admin.firestore() };
}

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed." });
  try {
    const token = (req.headers.authorization || "").replace(/^Bearer /, "");
    if (!token) return res.status(401).json({ error: "Sign in required." });
    const { auth, db } = getServices();
    const decoded = await auth.verifyIdToken(token);
    if (!process.env.SUNNET_ADMIN_UID || decoded.uid !== process.env.SUNNET_ADMIN_UID) {
      return res.status(403).json({ error: "Administrator access denied." });
    }
    const names = ["users", "campaigns", "payments", "withdrawals", "advertisingTransactions"];
    const snapshots = await Promise.all(names.map(name => db.collection(name).orderBy("createdAt", "desc").limit(100).get().catch(() => db.collection(name).limit(100).get())));
    const records = Object.fromEntries(names.map((name, i) => [
      name,
      snapshots[i].docs.map(doc => ({ id: doc.id, ...doc.data() }))
    ]));
    return res.status(200).json({ success: true, records });
  } catch (error) {
    console.error("SUNNET admin overview:", error);
    return res.status(500).json({ error: "Could not load the admin dashboard." });
  }
}
