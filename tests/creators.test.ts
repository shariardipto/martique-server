import { beforeAll, describe, expect, it } from "vitest";
import { products } from "../src/config/database.js";
import type { UserDoc } from "../src/types.js";
import { call, makeCategory, makeProduct, makeUser, start } from "./helpers.js";

let admin: UserDoc, sellers: UserDoc[], empty: UserDoc;
const slug = (seller: UserDoc) => seller.store!.slug;
const onHome = async () => (await call("get", "/sellers/featured")).body.data.map((store: { slug: string }) => store.slug) as string[];
const choose = (body: object, user: UserDoc | null = admin) => call("patch", "/admin/creators/choice", user, body);

beforeAll(async () => {
  await start();
  [admin, empty, ...sellers] = await Promise.all([makeUser("admin"), makeUser("seller"), ...Array.from({ length: 6 }, () => makeUser("seller"))]);
  const category = await makeCategory("Graphics");
  // The first seller sold most, the last one least.
  await Promise.all(sellers.map((seller, index) => makeProduct(seller, category, { totalSales: 60 - index * 10, name: `Best of ${index}` })));
  await makeProduct(sellers[0]!, category, { totalSales: 1 });
});

describe("featured creators", () => {
  it("shows the four best sellers with something on sale until an admin picks", async () => {
    expect(await onHome()).toEqual(sellers.slice(0, 4).map(slug));
    const { body } = await call("get", "/sellers/featured");
    expect(body.data[0]).toMatchObject({ productCount: 2, totalSales: 61, works: [{ name: "Best of 0" }, {}] });
    expect((await call("get", "/admin/creators/choice", admin)).body.data).toMatchObject({ mode: "auto", picked: [], places: 8, changedAt: null });
  });

  it("is for admins only", async () => {
    for (const user of [null, sellers[0]!]) {
      const expected = user ? 403 : 401;
      expect((await call("get", "/admin/creators", user)).status).toBe(expected);
      expect((await call("get", "/admin/creators/choice", user)).status).toBe(expected);
      expect((await choose({ mode: "manual", slugs: [slug(sellers[5]!)] }, user)).status).toBe(expected);
    }
    expect(await onHome()).toHaveLength(4);
  });

  it("shows the picked shops in their order, and goes back to automatic without forgetting them", async () => {
    const picked = [sellers[5]!, sellers[0]!, sellers[3]!].map(slug);
    expect((await choose({ mode: "manual", slugs: picked })).status).toBe(204);
    expect(await onHome()).toEqual(picked);
    expect((await choose({ mode: "auto" })).status).toBe(204);
    expect(await onHome()).toEqual(sellers.slice(0, 4).map(slug));
    const { data } = (await call("get", "/admin/creators/choice", admin)).body;
    expect(data).toMatchObject({ mode: "auto", changedBy: admin.name });
    expect(data.picked.map((store: { slug: string }) => store.slug)).toEqual(picked);
  });

  it("always finds three shops next door, picked ones first", async () => {
    await choose({ mode: "manual", slugs: [slug(sellers[5]!)] });
    const nextTo = async (seller: UserDoc) => (await call("get", `/sellers/${slug(seller)}/neighbours`)).body.data.map((store: { slug: string }) => store.slug);
    expect(await nextTo(sellers[0]!)).toEqual([sellers[5]!, sellers[1]!, sellers[2]!].map(slug));
    expect(await nextTo(sellers[5]!)).toEqual(sellers.slice(0, 3).map(slug));
    await choose({ mode: "auto" });
  });

  it("refuses nobody, too many, the same shop twice and shops that don't exist", async () => {
    const statuses = await Promise.all(
      [[], [...sellers, ...sellers, ...sellers].map(slug), [slug(sellers[0]!), slug(sellers[0]!)], [{ $ne: null }]].map(async (slugs) => (await choose({ mode: "manual", slugs })).status),
    );
    expect(statuses).toEqual([422, 422, 422, 422]);
    expect((await choose({ mode: "manual", slugs: ["nobody-here"] })).status).toBe(409);
    expect((await choose({ mode: "random" })).status).toBe(422);
  });

  it("skips picked shops that are blocked or empty, and never leaves the section empty", async () => {
    const [first, second] = [sellers[4]!, sellers[5]!];
    await choose({ mode: "manual", slugs: [slug(empty), slug(first), slug(second)] });
    expect(await onHome()).toEqual([slug(first), slug(second)]);
    await call("patch", `/admin/users/${first._id}`, admin, { action: "block" });
    expect(await onHome()).toEqual([slug(second)]);
    await products.updateMany({ sellerId: second._id }, { $set: { status: "archived" } });
    expect(await onHome()).toEqual(sellers.slice(0, 4).map(slug));
    await call("patch", `/admin/users/${first._id}`, admin, { action: "unblock" });
    expect(await onHome()).toEqual([slug(first)]);
  });

  it("lists every open shop to pick from, best sellers first", async () => {
    const { data, meta } = (await call("get", "/admin/creators?limit=3", admin)).body;
    expect(data.map((store: { slug: string }) => store.slug)).toEqual(sellers.slice(0, 3).map(slug));
    expect(meta).toMatchObject({ total: 7, totalPages: 3 });
    expect((await call("get", `/admin/creators?q=${encodeURIComponent(sellers[2]!.store!.name)}`, admin)).body.data[0].slug).toBe(slug(sellers[2]!));
    expect(JSON.stringify(data)).not.toMatch(/storageKey|person\d+@/);
  });
});
