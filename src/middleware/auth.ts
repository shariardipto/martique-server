import type { Request, RequestHandler } from "express";
import { createRemoteJWKSet, errors, jwtVerify, type JWTVerifyGetKey } from "jose";
import { ObjectId } from "mongodb";
import { users } from "../config/database.js";
import { env } from "../config/env.js";
import { forbidden, unauthorized, unavailable } from "../lib/api-error.js";
import type { Role, UserDoc } from "../types.js";

declare module "express-serve-static-core" {
  interface Request {
    user?: UserDoc;
  }
}

let keys: JWTVerifyGetKey = createRemoteJWKSet(new URL("/api/auth/jwks", env.CLIENT_ORIGIN), {
  timeoutDuration: 10_000,
  cacheMaxAge: 600_000,
});

/** Tests sign tokens with their own key. */
export const useTestKeys = (testKeys: JWTVerifyGetKey) => {
  if (env.NODE_ENV === "test") keys = testKeys;
};

/** Checks the Better Auth token and returns the user ID inside it. Nothing else in it is trusted. */
async function readToken(token: string): Promise<ObjectId> {
  try {
    const { payload } = await jwtVerify(token, keys, {
      algorithms: ["EdDSA"],
      issuer: env.CLIENT_ORIGIN,
      audience: env.CLIENT_ORIGIN,
      requiredClaims: ["sub", "exp"],
    });
    if (!payload.sub || !ObjectId.isValid(payload.sub)) throw unauthorized();
    return new ObjectId(payload.sub);
  } catch (error) {
    if (error instanceof errors.JWTExpired) throw unauthorized("Your session has expired. Please log in again.");
    if (error instanceof errors.JWKSTimeout || error instanceof TypeError) {
      throw unavailable("We couldn't check your login just now. Please try again.");
    }
    throw unauthorized();
  }
}

/**
 * Proves who is calling. Role and status come from the database on every
 * request, so blocking a user or approving a seller works immediately.
 */
export const verifyToken: RequestHandler = async (req, _res, next) => {
  const token = req.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw unauthorized();

  const user = await users.findOne({ _id: await readToken(token) });
  if (!user) throw unauthorized();
  if (user.status === "blocked") {
    throw forbidden("Your account is blocked. Please contact support.", "ACCOUNT_BLOCKED");
  }
  req.user = user;
  next();
};

const requireRole = (...roles: Role[]): RequestHandler[] => [
  verifyToken,
  (req, _res, next) => {
    if (!roles.includes(currentUser(req).role)) throw forbidden();
    next();
  },
];

/** Sellers can still buy, so they keep access to everything they bought before. */
export const verifyBuyer = requireRole("buyer", "seller");
export const verifySeller = requireRole("seller");
export const verifyAdmin = requireRole("admin");

export function currentUser(req: Request): UserDoc {
  if (!req.user) throw unauthorized();
  return req.user;
}
