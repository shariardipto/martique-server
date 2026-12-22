import { del, get, head, issueSignedToken, presignUrl, put } from "@vercel/blob";
import { generateClientTokenFromReadWriteToken } from "@vercel/blob/client";
import { env } from "../config/env.js";
import { badRequest, unavailable } from "../lib/api-error.js";

export const MAX_FILE_SIZE = 100 * 1024 * 1024;

const startsWith = (...signatures: string[]) => (start: string) => signatures.some((s) => start.startsWith(s));
const zipBased = startsWith("PK\x03\x04");

/** What sellers may upload, and how a real file of that type begins. */
const fileTypes: Record<string, (start: string) => boolean> = {
  ZIP: zipBased,
  EPUB: zipBased,
  PPTX: zipBased,
  FIG: startsWith("PK\x03\x04", "fig-kiwi"),
  PDF: startsWith("%PDF"),
  AI: startsWith("%PDF", "%!PS"),
  PSD: startsWith("8BPS"),
  PNG: startsWith("\x89PNG"),
  SVG: (start) => /<svg[\s>]/i.test(start),
};
export const FILE_TYPES = Object.keys(fileTypes);

function token() {
  if (!env.BLOB_READ_WRITE_TOKEN) throw unavailable("File storage isn't set up yet.");
  return env.BLOB_READ_WRITE_TOKEN;
}

const extensionOf = (fileName: string) => fileName.split(".").pop()?.toUpperCase() ?? "";

/** Lets one browser upload one file, straight into private storage. */
export async function allowUpload(sellerId: string, fileName: string, size: number) {
  if (!FILE_TYPES.includes(extensionOf(fileName))) {
    throw badRequest(`This file type isn't allowed. Use ${FILE_TYPES.join(", ")}.`);
  }
  if (size > MAX_FILE_SIZE) throw badRequest("The file is larger than 100 MB.");
  const safeName = fileName.replace(/[^\w.-]+/g, "-").slice(-80);
  const pathname = `products/${sellerId}/${crypto.randomUUID()}/${safeName}`;
  const uploadToken = await generateClientTokenFromReadWriteToken({
    token: token(),
    pathname,
    maximumSizeInBytes: MAX_FILE_SIZE,
    validUntil: Date.now() + 30 * 60_000,
    addRandomSuffix: false,
  });
  return { pathname, uploadToken };
}

/** Looks at what really arrived in storage. The browser's word for it is never used. */
export async function inspectUpload(sellerId: string, storageKey: string) {
  if (!storageKey.startsWith(`products/${sellerId}/`)) throw badRequest("Upload the product file again.");
  const info = await head(storageKey, { token: token() }).catch(() => null);
  if (!info) throw badRequest("The product file didn't arrive. Upload it again.");

  const fileName = storageKey.split("/").pop()!;
  const type = extensionOf(fileName);
  const file = await get(storageKey, { access: "private", token: token() });
  if (file?.statusCode !== 200) throw badRequest("The product file couldn't be read. Upload it again.");
  const reader = file.stream.getReader();
  const { value } = await reader.read();
  await reader.cancel().catch(() => undefined);
  const start = Buffer.from(value ?? []).subarray(0, 1024).toString("latin1");

  if (info.size > MAX_FILE_SIZE || !fileTypes[type]?.(start)) {
    await del(storageKey, { token: token() });
    throw badRequest(`This doesn't look like a real ${type} file. Please check it and upload it again.`);
  }
  return { storageKey, fileName, type, size: info.size };
}

/** A download address that stops working after a minute. */
export async function temporaryLink(storageKey: string): Promise<string> {
  const validUntil = Date.now() + 60_000;
  const signed = await issueSignedToken({ token: token(), pathname: storageKey, operations: ["get"], validUntil });
  const { presignedUrl } = await presignUrl(signed, {
    operation: "get",
    pathname: storageKey,
    access: "private",
    validUntil,
  });
  const url = new URL(presignedUrl);
  url.searchParams.set("download", "1");
  return url.toString();
}

export const deleteFile = (storageKey: string) => del(storageKey, { token: token() });

/** Used by the demo data script. */
export const storeFile = (storageKey: string, body: Buffer) =>
  put(storageKey, body, { access: "private", token: token(), addRandomSuffix: false, allowOverwrite: true });
