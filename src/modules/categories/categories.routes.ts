import { Router } from "express";
import { idParam } from "../../lib/ids.js";
import { verifyAdmin } from "../../middleware/auth.js";
import { categorySchema, createCategory, listCategories, updateCategory } from "./categories.service.js";

export const categoryRoutes = Router();
categoryRoutes.get("/", async (_req, res) => {
  res.json({ data: await listCategories() });
});

export const adminCategories = Router();
adminCategories.use(verifyAdmin);
adminCategories.get("/", async (_req, res) => {
  res.json({ data: await listCategories(true) });
});
adminCategories.post("/", async (req, res) => {
  res.status(201).json({ data: await createCategory(categorySchema.parse(req.body)) });
});
adminCategories.patch("/:id", async (req, res) => {
  await updateCategory(idParam(req.params.id, "Category"), categorySchema.partial().parse(req.body));
  res.status(204).end();
});
