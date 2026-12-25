import { Router } from "express";
import type { Filter } from "mongodb";
import { z } from "zod";
import { users } from "../../config/database.js";
import { idParam } from "../../lib/ids.js";
import { contains, listQuery, paginate } from "../../lib/list.js";
import { decisionSchema } from "../../lib/moderation.js";
import { currentUser, verifyAdmin, verifySeller } from "../../middleware/auth.js";
import type { UserDoc } from "../../types.js";
import {
  chooseCreators,
  creatorChoice,
  creatorSchema,
  decideApplication,
  decideBadge,
  featuredCreators,
  neighbours,
  openShops,
  publicStore,
  requestBadge,
  storeReviews,
  storeSchema,
  verificationSchema,
} from "./sellers.service.js";

export const publicSellers = Router();
publicSellers.get("/featured", async (_req, res) => {
  res.json({ data: await featuredCreators() });
});
publicSellers.get("/:slug", async (req, res) => {
  res.json({ data: await publicStore(req.params.slug) });
});
publicSellers.get("/:slug/neighbours", async (req, res) => {
  res.json({ data: await neighbours(req.params.slug) });
});
publicSellers.get("/:slug/reviews", async (req, res) => {
  res.json(await storeReviews(req.params.slug, listQuery.parse(req.query)));
});

export const sellerStore = Router();
sellerStore.use(verifySeller);
sellerStore.patch("/store", async (req, res) => {
  const { description, contactEmail, links } = storeSchema.parse(req.body);
  await users.updateOne(
    { _id: currentUser(req)._id },
    { $set: { "store.description": description, "store.contactEmail": contactEmail, "store.links": links } },
  );
  res.status(204).end();
});
sellerStore.post("/verification", async (req, res) => {
  await requestBadge(currentUser(req), verificationSchema.parse(req.body));
  res.status(201).json({ data: { status: "pending" } });
});

const reviewQuery = listQuery.extend({
  status: z.enum(["pending", "approved", "rejected"]).optional().catch(undefined),
});

const person = ({ _id, name, email, image }: UserDoc) => ({ id: _id.toString(), name, email, image: image ?? null });

export const adminApplications = Router();
adminApplications.use(verifyAdmin);
adminApplications.get("/", async (req, res) => {
  const query = reviewQuery.parse(req.query);
  const filter: Filter<UserDoc> = {
    "sellerApplication.status": query.status ?? { $exists: true },
    ...(query.q && {
      $or: [{ name: contains(query.q) }, { email: contains(query.q) }, { "sellerApplication.storeName": contains(query.q) }],
    }),
  };
  res.json(
    await paginate(users, filter, { "sellerApplication.submittedAt": -1 }, query, (user) => ({
      ...person(user),
      ...user.sellerApplication!,
    })),
  );
});
adminApplications.patch("/:userId", async (req, res) => {
  await decideApplication(idParam(req.params.userId, "Application"), decisionSchema.parse(req.body));
  res.status(204).end();
});

export const adminVerifications = Router();
adminVerifications.use(verifyAdmin);
adminVerifications.get("/", async (req, res) => {
  const query = reviewQuery.parse(req.query);
  const filter: Filter<UserDoc> = {
    "verification.status": query.status ?? { $exists: true },
    ...(query.q && { $or: [{ "store.name": contains(query.q) }, { email: contains(query.q) }] }),
  };
  res.json(
    await paginate(users, filter, { "verification.submittedAt": -1 }, query, (user) => ({
      ...person(user),
      storeName: user.store?.name ?? user.name,
      ...user.verification!,
    })),
  );
});
adminVerifications.patch("/:userId", async (req, res) => {
  await decideBadge(idParam(req.params.userId, "Request"), decisionSchema.parse(req.body));
  res.status(204).end();
});

/** "Featured creators" on the home page. */
export const adminCreators = Router();
adminCreators.use(verifyAdmin);
adminCreators.get("/", async (req, res) => {
  res.json(await openShops(listQuery.parse(req.query)));
});
adminCreators.get("/choice", async (_req, res) => {
  res.json({ data: await creatorChoice() });
});
adminCreators.patch("/choice", async (req, res) => {
  await chooseCreators(currentUser(req), creatorSchema.parse(req.body));
  res.status(204).end();
});
