import { randomInt } from "node:crypto";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { notFound } from "./api-error.js";

export const objectId = z
  .string()
  .regex(/^[a-f\d]{24}$/i, "Invalid ID")
  .transform((value) => new ObjectId(value));

/** An ID from the URL. A malformed one is simply something that doesn't exist. */
export function idParam(value: unknown, what: string): ObjectId {
  const result = objectId.safeParse(value);
  if (!result.success) throw notFound(what);
  return result.data;
}

export const slugify = (text: string) =>
  text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "item";

// No 0/O or 1/I, so an ID can be read out loud.
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const readableId = (prefix: string, length: number) =>
  `${prefix}-${Array.from({ length }, () => ALPHABET[randomInt(ALPHABET.length)]).join("")}`;
