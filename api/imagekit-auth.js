import { createHmac, randomUUID } from "node:crypto";

export default function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed." });
  const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
  const publicKey = process.env.IMAGEKIT_PUBLIC_KEY || process.env.NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY;
  if (!privateKey || !publicKey) {
    return res.status(503).json({ error: "Image uploads are not configured yet." });
  }
  const token = randomUUID();
  const expire = Math.floor(Date.now() / 1000) + 30 * 60;
  const signature = createHmac("sha1", privateKey).update(token + expire).digest("hex");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  return res.status(200).json({ token, expire, signature, publicKey });
}
