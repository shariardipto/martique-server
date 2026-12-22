import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { ApiError } from "../lib/api-error.js";

/** Counts per server instance, so on Vercel the limit is approximate. */
export const limit = (max: number, minutes: number, what: string) =>
  rateLimit({
    windowMs: minutes * 60_000,
    limit: max,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === "test",
    keyGenerator: (req) => req.user?._id.toString() ?? ipKeyGenerator(req.ip ?? "unknown"),
    handler: () => {
      throw new ApiError(429, "TOO_MANY_REQUESTS", `Too many ${what}. Please wait a few minutes and try again.`);
    },
  });
