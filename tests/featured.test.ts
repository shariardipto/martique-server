import { beforeAll, describe, expect, it } from "vitest";
import { db, products } from "../src/config/database.js";
import type { ProductDoc, UserDoc } from "../src/types.js";
import { call, makeCategory, makeProduct, makeUser, start } from "./helpers.js";

let admin: UserDoc, seller: UserDoc, rated: ProductDoc[];
type Card = { slug: string; onSale?: boolean };
const slugs = (list: Card[]) => list.map(({ slug }) => slug);
const onHome = async () => slugs((await call("get", "/products/featured")).body.data);
const choose = (body: object, user: UserDoc | null = admin) => call("patch", "/admin/products/choice", user, body);
const choice = async () => (await call("get", "/admin/products/choice", admin)).body.data;

beforeAll(async () => {
  await start();
  [admin, seller] = await Promise.all([makeUser("admin"), makeUser("seller")]);
  const category = await makeCategory("Graphics");
  // The first product has the best rating, the last one the worst.
  rated = await Promise.all(Array.from({ length: 9 }, (_, index) => makeProduct(seller, category, { ratingAvg: 5 - index * 0.4, ratingCount: 3 })));
});

describe("featured products", () => {
  it("shows the six highest rated products until an admin picks", async () => {
    expect(await onHome()).toEqual(slugs(rated.slice(0, 6)));
    expect(await choice()).toMatchObject({ mode: "auto", picked: [], places: 6, changedAt: null, changedBy: null });
    expect(slugs((await choice()).best)).toEqual(slugs(rated.slice(0, 6)));
  });

  it("is for admins only", async () => {
    for (const user of [null, seller]) {
      const expected = user ? 403 : 401;
      expect((await call("get", "/admin/products/choice", user)).status).toBe(expected);
      expect((await choose({ mode: "manual", slugs: [rated[8]!.slug] }, user)).status).toBe(expected);
    }
    expect(await onHome()).toHaveLength(6);
  });

  it("shows the picked products in their order, and goes back to automatic without forgetting them", async () => {
    const picked = slugs([rated[8]!, rated[0]!, rated[6]!]);
    expect((await choose({ mode: "manual", slugs: picked })).status).toBe(204);
    expect(await onHome()).toEqual(picked);
    expect((await choose({ mode: "auto" })).status).toBe(204);
    expect(await onHome()).toEqual(slugs(rated.slice(0, 6)));
    const now = await choice();
    expect(now).toMatchObject({ mode: "auto", changedBy: admin.name });
    expect(slugs(now.picked)).toEqual(picked);
  });

  it("leaves the choice of creators alone", async () => {
    await choose({ mode: "manual", slugs: [rated[8]!.slug] });
    expect((await call("get", "/admin/creators/choice", admin)).body.data).toMatchObject({ mode: "auto", picked: [], places: 8 });
  });

  it("refuses nothing, too many, the same one twice and products that don't exist", async () => {
    const statuses = await Promise.all(
      [[], slugs(rated.slice(0, 7)), [rated[0]!.slug, rated[0]!.slug], [{ $ne: null }]].map(async (list) => (await choose({ mode: "manual", slugs: list })).status),
    );
    expect(statuses).toEqual([422, 422, 422, 422]);
    expect((await choose({ mode: "manual", slugs: ["not-here"] })).status).toBe(409);
    expect((await choose({ mode: "random" })).status).toBe(422);
    expect(await onHome()).toEqual([rated[8]!.slug]);
  });

  it("skips picked products that aren't on sale and tells the admin, and never leaves the belts empty", async () => {
    const [waits, stays] = [rated[7]!, rated[8]!];
    await choose({ mode: "manual", slugs: slugs([waits, stays]) });
    await products.updateOne({ _id: waits._id }, { $set: { status: "pending" } });
    expect(await onHome()).toEqual([stays.slug]);
    expect((await choice()).picked).toMatchObject([{ slug: waits.slug, onSale: false }, { slug: stays.slug, onSale: true }]);
    // The order can still change while one of them waits.
    expect((await choose({ mode: "manual", slugs: slugs([stays, waits]) })).status).toBe(204);
    await products.updateOne({ _id: stays._id }, { $set: { hidden: true } });
    expect(await onHome()).toEqual(slugs(rated.slice(0, 6)));
    await call("patch", `/admin/products/${waits._id}`, admin, { decision: "approve" });
    expect(await onHome()).toEqual([waits.slug]);
  });

  it("forgets a deleted product, so a new one with the same address isn't picked", async () => {
    const gone = rated[6]!;
    await choose({ mode: "manual", slugs: slugs([gone, rated[1]!]) });
    expect((await call("delete", `/admin/products/${gone._id}`, admin)).body.data).toEqual({ result: "deleted" });
    await products.insertOne(gone);
    expect(await onHome()).toEqual([rated[1]!.slug]);
    expect(slugs((await choice()).picked)).toEqual([rated[1]!.slug]);
  });

  it("keeps the picks on the products, without a collection of its own", async () => {
    await choose({ mode: "manual", slugs: slugs([rated[2]!, rated[0]!]) });
    const noted = await products.find({ featured: { $exists: true } }).sort({ "featured.place": 1 }).toArray();
    expect(noted.map(({ slug, featured }) => [slug, featured!.place, featured!.on])).toEqual([[rated[2]!.slug, 0, true], [rated[0]!.slug, 1, true]]);
    // The date that visitors see on a product is about the product, not about the home page.
    expect(noted[0]!.updatedAt).toEqual(rated[2]!.updatedAt);
    expect((await db.listCollections().toArray()).map(({ name }) => name).sort()).toEqual(["categories", "orders", "payments", "products", "reviews", "users"]);
    const pages = await Promise.all([call("get", `/products/${rated[2]!.slug}`), call("get", "/products"), call("get", "/seller/products", seller)]);
    expect(JSON.stringify(pages.map(({ body }) => body))).not.toContain(admin.name);
  });

  it("never gives away where the file is", async () => {
    expect(JSON.stringify([await choice(), (await call("get", "/products/featured")).body])).not.toMatch(/storageKey|secret/);
  });
});
