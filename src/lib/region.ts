import type { Request } from "express";
import type { Region } from "../types.js";

/** The visitor's choice wins, then their location. Prices are equal either way, so this is safe. */
export function regionOf(req: Request): Region {
  const chosen = req.get("x-region");
  if (chosen === "BD" || chosen === "INTL") return chosen;
  const country = req.get("x-vercel-ip-country");
  return !country || country === "BD" ? "BD" : "INTL";
}
