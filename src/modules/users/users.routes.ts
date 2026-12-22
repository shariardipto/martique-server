import { Router } from "express";
import type { Filter } from "mongodb";
import { z } from "zod";
import { users } from "../../config/database.js";
import { idParam } from "../../lib/ids.js";
import { contains, listQuery, paginate } from "../../lib/list.js";
import { currentUser, verifyAdmin, verifyToken } from "../../middleware/auth.js";
import type { UserDoc } from "../../types.js";
import { applicationSchema, applyToSell } from "../sellers/sellers.service.js";
import { changeUser, profile, userAction, userDetails } from "./users.service.js";

export const me = Router();
me.use(verifyToken);
me.get("/", (req, res) => {
  res.json({ data: profile(currentUser(req)) });
});
me.post("/seller-application", async (req, res) => {
  await applyToSell(currentUser(req), applicationSchema.parse(req.body));
  res.status(201).json({ data: { status: "pending" } });
});

const userQuery = listQuery.extend({
  role: z.enum(["buyer", "seller", "admin"]).optional().catch(undefined),
  status: z.enum(["active", "blocked"]).optional().catch(undefined),
});

export const adminUsers = Router();
adminUsers.use(verifyAdmin);
adminUsers.get("/", async (req, res) => {
  const query = userQuery.parse(req.query);
  const filter: Filter<UserDoc> = {
    ...(query.role && { role: query.role }),
    ...(query.status && { status: query.status }),
    ...(query.q && { $or: [{ name: contains(query.q) }, { email: contains(query.q) }] }),
  };
  res.json(await paginate(users, filter, { createdAt: -1, _id: -1 }, query, profile));
});
adminUsers.get("/:id", async (req, res) => {
  res.json({ data: await userDetails(idParam(req.params.id, "User")) });
});
adminUsers.patch("/:id", async (req, res) => {
  await changeUser(currentUser(req), idParam(req.params.id, "User"), userAction.parse(req.body));
  res.status(204).end();
});
