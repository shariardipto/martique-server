import { ObjectId } from "mongodb";
import { beforeAll, describe, expect, it } from "vitest";
import { products, reviews, users } from "../src/config/database.js";
import type { UserDoc } from "../src/types.js";
import { call, makeCategory, makeProduct, makeUser, start, strangerKey, tokenFor } from "./helpers.js";

let buyer: UserDoc, seller: UserDoc, other: UserDoc, admin: UserDoc;
let category: Awaited<ReturnType<typeof makeCategory>>;
beforeAll(async () => {
  await start();
  [buyer, seller, other, admin] = await Promise.all([makeUser("buyer"), makeUser("seller"), makeUser("seller"), makeUser("admin")]);
  category = await makeCategory("UI Kits");
});

describe("who gets in", () => {
  it("refuses missing, broken, expired, foreign and wrong-issuer tokens", async () => {
    const bearer = async (token: string) => (await call("get", "/me", null, undefined, { Authorization: `Bearer ${token}` })).status;
    expect((await call("get", "/me")).status).toBe(401);
    expect(await bearer("not.a.token")).toBe(401);
    expect(await bearer(await tokenFor(buyer._id, { expires: "-1m" }))).toBe(401);
    expect(await bearer(await tokenFor(buyer._id, { key: strangerKey }))).toBe(401);
    expect(await bearer(await tokenFor(buyer._id, { issuer: "https://evil.example.com" }))).toBe(401);
    expect(await bearer(await tokenFor(new ObjectId()))).toBe(401);
    expect(await bearer(await tokenFor(buyer._id))).toBe(200);
  });

  it("uses the role in the database, not the one in the token", async () => {
    const paths = { "/cart": [200, 200, 403], "/orders": [200, 200, 403], "/seller/products": [403, 200, 403], "/seller/sales": [403, 200, 403],
      "/stats/seller": [403, 200, 403], "/stats/admin": [403, 403, 200], "/admin/users": [403, 403, 200], "/admin/products": [403, 403, 200],
      "/admin/orders": [403, 403, 200], "/admin/payments": [403, 403, 200], "/admin/reviews": [403, 403, 200], "/admin/categories": [403, 403, 200],
      "/admin/coupons": [403, 403, 200], "/admin/applications": [403, 403, 200] };
    await Promise.all(
      Object.entries(paths).map(async ([path, expected]) => {
        const got = await Promise.all([buyer, seller, admin].map(async (user) => (await call("get", path, user)).status));
        expect(got, path).toEqual(expected);
      }),
    );
  });

  it("locks a blocked user out at once and takes a blocked seller's products off sale", async () => {
    const target = await makeUser("seller");
    const product = await makeProduct(target, category);
    expect((await call("get", `/products/${product.slug}`)).status).toBe(200);
    expect((await call("patch", `/admin/users/${target._id}`, admin, { action: "block" })).status).toBe(204);
    const blocked = await call("get", "/seller/products", target);
    expect([blocked.status, blocked.body.error?.code]).toEqual([403, "ACCOUNT_BLOCKED"]);
    expect((await call("get", `/products/${product.slug}`)).status).toBe(404);
    await call("patch", `/admin/users/${target._id}`, admin, { action: "unblock" });
    expect((await call("get", `/products/${product.slug}`)).status).toBe(200);
  });

  it("never lets an admin block themselves", async () => {
    expect((await call("patch", `/admin/users/${admin._id}`, admin, { action: "block" })).status).toBeGreaterThanOrEqual(400);
    expect((await users.findOne({ _id: admin._id }))!.status).toBe("active");
  });
});

describe("seller applications", () => {
  it("turns a buyer into a seller only after an admin approves", async () => {
    const hopeful = await makeUser("buyer");
    const form = { storeName: "Quiet Tools", storeDescription: "Small tools for people who like calm software.", portfolioUrl: "https://example.com/work", focus: "Source code" };
    expect((await call("post", "/me/seller-application", hopeful, form)).status).toBeLessThan(300);
    expect((await call("post", "/me/seller-application", hopeful, form)).status).toBe(409);
    expect((await call("get", "/seller/products", hopeful)).status).toBe(403);
    expect((await call("patch", `/admin/applications/${hopeful._id}`, seller, { decision: "approve" })).status).toBe(403);
    expect((await call("patch", `/admin/applications/${hopeful._id}`, admin, { decision: "approve" })).status).toBe(204);
    expect((await call("get", "/seller/products", hopeful)).status).toBe(200);
  });

  it("needs a reason to reject, and shows it to the applicant", async () => {
    const hopeful = await makeUser("buyer");
    await call("post", "/me/seller-application", hopeful, { storeName: "No Luck", storeDescription: "Everything for everyone, always at the best price.", focus: "Everything" });
    expect((await call("patch", `/admin/applications/${hopeful._id}`, admin, { decision: "reject" })).status).toBe(422);
    await call("patch", `/admin/applications/${hopeful._id}`, admin, { decision: "reject", reason: "Please show us work of your own." });
    expect((await call("get", "/me", hopeful)).body.data).toMatchObject({ role: "buyer", application: { status: "rejected", reason: "Please show us work of your own." } });
  });
});

describe("products", () => {
  const body = () => ({
    name: "Quiet Dashboard", categoryId: category._id.toString(), shortDescription: "A dashboard that keeps its voice down.", description: "Forty screens. ".repeat(10),
    thumbnail: "https://example.com/a.png", previews: ["https://example.com/b.png"], storageKey: `products/${seller._id}/x/file.zip`, priceUsd: 3000, discountUsd: 2000, tags: ["dashboard"],
  });

  it("keeps a new product out of the shop until an admin approves it", async () => {
    // Anything the seller isn't allowed to decide is ignored.
    const made = await call("post", "/seller/products", seller, { ...body(), status: "approved", totalSales: 999, ratingAvg: 5, sellerId: other._id.toString() });
    expect(made.status).toBe(201);
    const { id } = made.body.data;
    const saved = (await products.findOne({ _id: new ObjectId(id as string) }))!;
    expect(saved).toMatchObject({ status: "pending", totalSales: 0, ratingAvg: 0, finalUsd: 2000 });
    expect(saved.sellerId.equals(seller._id)).toBe(true);
    expect((await call("get", `/products/${saved.slug}`)).status).toBe(404);
    expect((await call("patch", `/admin/products/${id}`, seller, { decision: "approve" })).status).toBe(403);
    expect((await call("patch", `/admin/products/${id}`, admin, { decision: "approve" })).status).toBe(204);
    expect((await call("get", `/products/${saved.slug}`)).status).toBe(200);
  });

  it("refuses a discount that isn't lower and someone else's file", async () => {
    expect((await call("post", "/seller/products", seller, { ...body(), discountUsd: 3000 })).status).toBe(422);
    expect((await call("post", "/seller/products", seller, { ...body(), storageKey: `products/${other._id}/x/file.zip` })).status).toBeGreaterThanOrEqual(400);
  });

  it("lets only the owner see, change or remove a product", async () => {
    const product = await makeProduct(seller, category);
    const path = `/seller/products/${product._id}`;
    expect((await call("get", path, other)).status).toBe(404);
    expect((await call("patch", path, other, { name: "Stolen name" })).status).toBe(404);
    expect((await call("delete", path, other)).status).toBe(404);
    expect((await products.findOne({ _id: product._id }))!.name).toBe(product.name);
  });

  it("never sends the private file address to anyone", async () => {
    const product = await makeProduct(seller, category);
    const answers = await Promise.all([
      call("get", "/products"), call("get", `/products/${product.slug}`), call("get", `/sellers/${seller.store!.slug}`), call("get", "/products/recent"),
      call("get", "/seller/products", seller), call("get", `/seller/products/${product._id}`, seller), call("get", "/admin/products", admin), call("get", `/admin/products/${product._id}`, admin),
    ]);
    for (const { status, text } of answers) {
      expect(status).toBe(200);
      expect(text).not.toContain("storageKey");
      expect(text).not.toContain("/secret/");
    }
  });

  it("searches, filters and survives odd input", async () => {
    await makeProduct(seller, category, { name: "Marmalade (special) kit", slug: "marmalade" });
    expect((await call("get", `/products?q=${encodeURIComponent("marmalade (")}`)).body.data).toHaveLength(1);
    expect((await call("get", `/products?q=${encodeURIComponent(".*")}`)).body.data).toHaveLength(0);
    expect((await call("get", "/products?page=-4&limit=99999&min=abc&sort=drop")).status).toBe(200);
    expect((await call("get", "/products?q[$ne]=1")).status).toBe(200);
  });

  it("shows a shop with its own products and reviews only", async () => {
    const shop = await makeUser("seller");
    const [sold, hidden, foreign] = await Promise.all([
      makeProduct(shop, category),
      makeProduct(shop, category, { status: "archived" }),
      makeProduct(other, category),
    ]);
    const review = (product: typeof sold, rating: number, removed = false) => ({
      _id: new ObjectId(), productId: product._id, productName: product.name, productSlug: product.slug, sellerId: product.sellerId,
      orderId: new ObjectId(), buyerId: new ObjectId(), buyerName: "Rafi", rating, comment: `A comment with ${rating} stars`, removed, createdAt: new Date(), updatedAt: new Date(),
    });
    await reviews.insertMany([review(sold, 5), review(sold, 4), review(sold, 1, true), review(hidden, 2), review(foreign, 3)]);
    const path = `/sellers/${shop.store!.slug}`;
    expect((await call("get", path)).body.data.kinds).toEqual([{ slug: category.slug, name: category.name, count: 1 }]);
    const { body } = await call("get", `${path}/reviews`);
    expect(body.stars).toEqual([0, 0, 0, 1, 1]);
    expect(body.data.map((one: { rating: number }) => one.rating).sort()).toEqual([4, 5]);
    expect((await call("get", "/sellers/nobody-here/reviews")).status).toBe(404);
  });
});
