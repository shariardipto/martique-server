import { Router } from "express";
import { regionOf } from "../../lib/region.js";
import { currentUser, verifyBuyer } from "../../middleware/auth.js";
import { limit } from "../../middleware/rate-limit.js";
import { checkoutSchema, quote, quoteView, startCheckout } from "./checkout.service.js";

export const checkout = Router();
checkout.use(verifyBuyer);
checkout.post("/quote", async (req, res) => {
  res.json({ data: quoteView(await quote(currentUser(req), regionOf(req), checkoutSchema.parse(req.body ?? {}))) });
});
checkout.post("/", limit(15, 10, "checkout attempts"), async (req, res) => {
  res.status(201).json({ data: await startCheckout(currentUser(req), regionOf(req), checkoutSchema.parse(req.body ?? {})) });
});
