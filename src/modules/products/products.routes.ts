import { Router } from "express";
import type { Filter } from "mongodb";
import { products } from "../../config/database.js";
import { temporaryLink } from "../../integrations/blob.js";
import { notFound } from "../../lib/api-error.js";
import { idParam } from "../../lib/ids.js";
import { contains, paginate } from "../../lib/list.js";
import { decisionSchema } from "../../lib/moderation.js";
import { regionOf } from "../../lib/region.js";
import { currentUser, verifyAdmin, verifySeller } from "../../middleware/auth.js";
import type { ProductDoc } from "../../types.js";
import { createProductSchema, exploreQuery, manageQuery, updateProductSchema } from "./products.schema.js";
import {
  archiveProduct,
  chooseProducts,
  createProduct,
  decideProduct,
  explore,
  featuredProducts,
  featuredSchema,
  onSale,
  ownProduct,
  productChoice,
  removeProduct,
  shelf,
  updateProduct,
} from "./products.service.js";
import { productDetail, productForStaff } from "./products.views.js";

export const publicProducts = Router();

publicProducts.get("/", async (req, res) => {
  res.json(await explore(exploreQuery.parse(req.query), regionOf(req)));
});
publicProducts.get("/featured", async (_req, res) => {
  res.json({ data: await featuredProducts() });
});
publicProducts.get("/trending", async (_req, res) => {
  res.json({ data: await shelf({ totalSales: -1, _id: 1 }, 8, { totalSales: { $gt: 0 } }) });
});
publicProducts.get("/recent", async (_req, res) => {
  res.json({ data: await shelf({ createdAt: -1, _id: -1 }, 4) });
});
publicProducts.get("/:slug", async (req, res) => {
  const product = await products.findOne({ slug: req.params.slug, ...onSale });
  if (!product) throw notFound("Product");
  const related = await shelf({ totalSales: -1, _id: 1 }, 4, {
    categoryId: product.categoryId,
    _id: { $ne: product._id },
  });
  res.json({ data: { ...productDetail(product), related } });
});

export const sellerProducts = Router();
sellerProducts.use(verifySeller);

sellerProducts.get("/", async (req, res) => {
  const query = manageQuery.parse(req.query);
  const filter: Filter<ProductDoc> = {
    sellerId: currentUser(req)._id,
    ...(query.status && { status: query.status }),
    ...(query.q && { name: contains(query.q) }),
  };
  res.json(await paginate(products, filter, { createdAt: -1, _id: -1 }, query, productForStaff));
});
sellerProducts.post("/", async (req, res) => {
  res.status(201).json({ data: await createProduct(currentUser(req), createProductSchema.parse(req.body)) });
});
sellerProducts.get("/:id", async (req, res) => {
  res.json({ data: productForStaff(await ownProduct(currentUser(req), idParam(req.params.id, "Product"))) });
});
sellerProducts.patch("/:id", async (req, res) => {
  const id = idParam(req.params.id, "Product");
  res.json({ data: await updateProduct(currentUser(req), id, updateProductSchema.parse(req.body)) });
});
sellerProducts.post("/:id/archive", async (req, res) => {
  await archiveProduct((await ownProduct(currentUser(req), idParam(req.params.id, "Product")))._id);
  res.json({ data: { result: "archived" } });
});
sellerProducts.delete("/:id", async (req, res) => {
  const product = await ownProduct(currentUser(req), idParam(req.params.id, "Product"));
  res.json({ data: { result: await removeProduct(product) } });
});

export const adminProducts = Router();
adminProducts.use(verifyAdmin);

async function anyProduct(value: unknown) {
  const product = await products.findOne({ _id: idParam(value, "Product") });
  if (!product) throw notFound("Product");
  return product;
}

adminProducts.get("/", async (req, res) => {
  const query = manageQuery.parse(req.query);
  const filter: Filter<ProductDoc> = {
    ...(query.status && { status: query.status }),
    ...(query.q && { $or: [{ name: contains(query.q) }, { sellerName: contains(query.q) }] }),
  };
  res.json(await paginate(products, filter, { createdAt: -1, _id: -1 }, query, productForStaff));
});
/** "Featured products" on the home page. */
adminProducts.get("/choice", async (_req, res) => {
  res.json({ data: await productChoice() });
});
adminProducts.patch("/choice", async (req, res) => {
  await chooseProducts(currentUser(req), featuredSchema.parse(req.body));
  res.status(204).end();
});
adminProducts.get("/:id", async (req, res) => {
  res.json({ data: productForStaff(await anyProduct(req.params.id)) });
});
/** Admins check the real file before approving it. */
adminProducts.post("/:id/file", async (req, res) => {
  res.json({ data: { url: await temporaryLink((await anyProduct(req.params.id)).file.storageKey) } });
});
adminProducts.patch("/:id", async (req, res) => {
  await decideProduct((await anyProduct(req.params.id))._id, decisionSchema.parse(req.body));
  res.status(204).end();
});
adminProducts.post("/:id/archive", async (req, res) => {
  await archiveProduct((await anyProduct(req.params.id))._id);
  res.json({ data: { result: "archived" } });
});
adminProducts.delete("/:id", async (req, res) => {
  res.json({ data: { result: await removeProduct(await anyProduct(req.params.id)) } });
});
