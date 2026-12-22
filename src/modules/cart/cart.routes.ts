import { Router } from "express";
import type { ObjectId } from "mongodb";
import { orders, products, users } from "../../config/database.js";
import { badRequest, conflict, notFound } from "../../lib/api-error.js";
import { idParam } from "../../lib/ids.js";
import { currentUser, verifyBuyer } from "../../middleware/auth.js";
import type { SavedProduct, UserDoc } from "../../types.js";
import { onSale } from "../products/products.service.js";
import { productCard } from "../products/products.views.js";

type List = "cart" | "wishlist";

/** Everything this buyer has already paid for. */
export async function ownedProducts(buyerId: ObjectId): Promise<Set<string>> {
  const ids = await orders.distinct("items.productId", { "buyer.id": buyerId, paymentStatus: "paid" });
  return new Set(ids.map(String));
}

/** Products on a saved list that can still be bought, newest first. */
async function savedProducts(saved: SavedProduct[] = []) {
  const docs = await products.find({ ...onSale, _id: { $in: saved.map((item) => item.productId) } }).toArray();
  const byId = new Map(docs.map((doc) => [doc._id.toString(), doc]));
  return [...saved].reverse().flatMap((item) => {
    const doc = byId.get(item.productId.toString());
    return doc ? [productCard(doc)] : [];
  });
}

async function save(user: UserDoc, list: List, productId: ObjectId) {
  const product = await products.findOne({ ...onSale, _id: productId });
  if (!product) throw notFound("Product");
  if (list === "cart") {
    if (product.sellerId.equals(user._id)) throw badRequest("This is your own product.");
    if ((await ownedProducts(user._id)).has(productId.toString())) {
      throw conflict("You already own this product. Find it in your purchases.", "ALREADY_OWNED");
    }
    if ((user.cart?.length ?? 0) >= 20) throw conflict("Your cart is full. Check out first.");
  }
  // The condition makes duplicates impossible, even with two clicks at once.
  await users.updateOne(
    { _id: user._id, [`${list}.productId`]: { $ne: productId } },
    { $push: { [list]: { productId, addedAt: new Date() } } },
  );
}

function listRoutes(list: List) {
  const router = Router();
  router.use(verifyBuyer);
  router.get("/", async (req, res) => {
    res.json({ data: await savedProducts(currentUser(req)[list]) });
  });
  router.post("/:productId", async (req, res) => {
    await save(currentUser(req), list, idParam(req.params.productId, "Product"));
    res.status(204).end();
  });
  router.delete("/:productId", async (req, res) => {
    const productId = idParam(req.params.productId, "Product");
    await users.updateOne({ _id: currentUser(req)._id }, { $pull: { [list]: { productId } } });
    res.status(204).end();
  });
  return router;
}

export const cart = listRoutes("cart");
export const wishlist = listRoutes("wishlist");

/** One small answer that lets every product button on the site show the right state. */
export const shopState = Router();
shopState.use(verifyBuyer);
shopState.get("/", async (req, res) => {
  const user = currentUser(req);
  const ids = (saved: SavedProduct[] = []) => saved.map((item) => item.productId.toString());
  res.json({
    data: { cart: ids(user.cart), wishlist: ids(user.wishlist), owned: [...(await ownedProducts(user._id))] },
  });
});

export const recentlyViewed = Router();
recentlyViewed.use(verifyBuyer);
recentlyViewed.get("/", async (req, res) => {
  const ids = currentUser(req).recentlyViewed ?? [];
  const docs = await products.find({ ...onSale, _id: { $in: ids } }).toArray();
  const byId = new Map(docs.map((doc) => [doc._id.toString(), doc]));
  res.json({ data: ids.flatMap((id) => (byId.has(id.toString()) ? [productCard(byId.get(id.toString())!)] : [])) });
});
recentlyViewed.post("/:productId", async (req, res) => {
  const productId = idParam(req.params.productId, "Product");
  const { _id } = currentUser(req);
  await users.updateOne({ _id }, { $pull: { recentlyViewed: productId } });
  await users.updateOne({ _id }, { $push: { recentlyViewed: { $each: [productId], $position: 0, $slice: 12 } } });
  res.status(204).end();
});
