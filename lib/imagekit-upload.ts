
export async function uploadToImageKit(file: File) {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select an image.");
  }

  const authResponse = await fetch("/api/imagekit-auth", {
    method: "GET",
    cache: "no-store",
  });

  const auth = await authResponse.json();

  if (!authResponse.ok) {
    throw new Error(auth.error || "Image upload authentication failed.");
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("fileName", file.name);
  formData.append("publicKey", auth.publicKey);
  formData.append("signature", auth.signature);
  formData.append("expire", String(auth.expire));
  formData.append("token", auth.token);
  formData.append("folder", "/sunnet");

  const response = await fetch(
    "https://upload.imagekit.io/api/v1/files/upload",
    {
      method: "POST",
      body: formData,
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Image upload failed.");
  }

  return {
    url: result.url as string,
    fileId: result.fileId as string,
    name: result.name as string,
  };
}
