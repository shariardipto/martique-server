import express, { Router } from "express";
import { z } from "zod";
import { allowUpload } from "../../integrations/blob.js";
import { uploadImage } from "../../integrations/imgbb.js";
import { badRequest } from "../../lib/api-error.js";
import { currentUser, verifySeller, verifyToken } from "../../middleware/auth.js";
import { limit } from "../../middleware/rate-limit.js";

export const uploads = Router();

uploads.post(
  "/image",
  verifyToken,
  limit(40, 10, "uploads"),
  express.raw({ type: ["image/jpeg", "image/png", "image/webp"], limit: "4mb" }),
  async (req, res) => {
    if (!Buffer.isBuffer(req.body)) throw badRequest("Upload a JPG, PNG or WebP image.");
    res.status(201).json({ data: { url: await uploadImage(req.body) } });
  },
);

const fileRequest = z.object({ fileName: z.string().trim().min(3).max(200), size: z.number().int().positive() });

uploads.post("/product-file", ...verifySeller, limit(30, 10, "uploads"), async (req, res) => {
  const { fileName, size } = fileRequest.parse(req.body);
  res.status(201).json({ data: await allowUpload(currentUser(req)._id.toString(), fileName, size) });
});
