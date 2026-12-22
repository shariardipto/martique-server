import { env } from "../config/env.js";
import { badRequest, unavailable } from "../lib/api-error.js";

const isImage = (file: Buffer) =>
  file.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) || // JPEG
  file.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])) || // PNG
  (file.subarray(0, 4).toString("latin1") === "RIFF" && file.subarray(8, 12).toString("latin1") === "WEBP");

/** Stores a public picture (profile photo, thumbnail, preview) and returns its address. */
export async function uploadImage(file: Buffer): Promise<string> {
  if (!env.IMGBB_API_KEY) throw unavailable("Image upload isn't set up yet.");
  if (!isImage(file)) throw badRequest("Upload a JPG, PNG or WebP image.");

  const form = new FormData();
  form.set("image", file.toString("base64"));
  const response = await fetch(`https://api.imgbb.com/1/upload?key=${env.IMGBB_API_KEY}`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(30_000),
  }).catch(() => null);
  const body = (await response?.json().catch(() => null)) as { data?: { url?: string } } | null;
  if (!response?.ok || !body?.data?.url) throw unavailable("The image couldn't be uploaded. Please try again.");
  return body.data.url;
}
