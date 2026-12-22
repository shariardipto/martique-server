import { Router } from "express";
import { z } from "zod";
import { categories } from "../../config/database.js";
import { conflict, notFound } from "../../lib/api-error.js";
import { objectId } from "../../lib/ids.js";
import { verifyAdmin } from "../../middleware/auth.js";

const couponSchema = z.object({
  categoryId: objectId,
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{4,20}$/, "Use 4 to 20 letters and numbers"),
  // 50% at most, so the cheapest product still costs what a card payment needs.
  percent: z.number().int().min(5, "The lowest discount is 5%").max(50, "The highest discount is 50%"),
  usageLimit: z.number().int().min(1).max(100_000),
  expiresAt: z.coerce.date().refine((date) => date > new Date(), "Choose a date in the future"),
});

/** Coupons live inside their category, which keeps the six collections the brief asks for. */
export const adminCoupons = Router();
adminCoupons.use(verifyAdmin);
adminCoupons.get("/", async (_req, res) => {
  const docs = await categories.find({ "coupons.0": { $exists: true } }).toArray();
  const list = docs.flatMap(({ name, coupons }) => coupons.map((coupon) => ({ ...coupon, category: name })));
  res.json({ data: list.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()) });
});
adminCoupons.post("/", async (req, res) => {
  const { categoryId, ...input } = couponSchema.parse(req.body);
  if (await categories.findOne({ "coupons.code": input.code })) throw conflict("This code is already in use.");
  const { matchedCount } = await categories.updateOne(
    { _id: categoryId },
    { $push: { coupons: { ...input, usedCount: 0, active: true, createdAt: new Date() } } },
  );
  if (!matchedCount) throw notFound("Category");
  res.status(201).json({ data: { code: input.code } });
});
adminCoupons.patch("/:code", async (req, res) => {
  const { active } = z.object({ active: z.boolean() }).parse(req.body);
  const { matchedCount } = await categories.updateOne(
    { "coupons.code": req.params.code },
    { $set: { "coupons.$.active": active } },
  );
  if (!matchedCount) throw notFound("Coupon");
  res.status(204).end();
});
