import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { ObjectId } from "mongodb";
import request from "supertest";
import { categories, products, users } from "../src/config/database.js";
import { createIndexes } from "../src/config/indexes.js";
import { createApp } from "../src/create-app.js";
import type { GatewayAnswer } from "../src/integrations/gateway.js";
import { useTestKeys } from "../src/middleware/auth.js";
import { gateways } from "../src/modules/checkout/checkout.service.js";
import type { ProductDoc, Role, UserDoc } from "../src/types.js";

const app = createApp();
const site = "http://localhost:3000";
const { privateKey, publicKey } = await generateKeyPair("EdDSA");
const stranger = await generateKeyPair("EdDSA");

export async function start() {
  useTestKeys(createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), kid: "test", alg: "EdDSA" }] }));
  await createIndexes();
}

export const tokenFor = (id: ObjectId, { expires = "15m", key = privateKey, issuer = site } = {}) =>
  new SignJWT({ role: "admin" }) // A role inside the token must never matter.
    .setProtectedHeader({ alg: "EdDSA", kid: "test" })
    .setSubject(id.toString())
    .setIssuer(issuer)
    .setAudience(site)
    .setExpirationTime(expires)
    .sign(key);
export const strangerKey = stranger.privateKey;

type Method = "get" | "post" | "patch" | "delete";
export async function call(method: Method, path: string, user?: UserDoc | null, body?: object, headers: Record<string, string> = {}) {
  const req = request(app)[method](`/api/v1${path}`).set({ "X-Region": "INTL", ...headers });
  if (user) req.set("Authorization", `Bearer ${await tokenFor(user._id)}`);
  return body ? req.send(body) : req;
}

let count = 0;
export async function makeUser(role: Role, extra: Partial<UserDoc> = {}): Promise<UserDoc> {
  const n = ++count;
  const user: UserDoc = {
    _id: new ObjectId(),
    name: `Person ${n}`,
    email: `person${n}@example.com`,
    emailVerified: false,
    role,
    status: "active",
    ...(role === "seller" && { store: { slug: `store-${n}`, name: `Store ${n}`, description: "A store for tests", verified: false } }),
    createdAt: new Date(),
    updatedAt: new Date(),
    ...extra,
  };
  await users.insertOne(user);
  return user;
}

export async function makeCategory(name: string, coupons: { code: string; percent: number; usageLimit?: number; expiresAt?: Date }[] = []) {
  const _id = new ObjectId();
  await categories.insertOne({
    _id, name, slug: name.toLowerCase().replace(/\W+/g, "-"), description: "", active: true, hue: 200, object: "tiles", order: 1, createdAt: new Date(),
    coupons: coupons.map((coupon) => ({
      usageLimit: 10, expiresAt: new Date(Date.now() + 86_400_000), usedCount: 0, active: true, createdAt: new Date(), ...coupon,
    })),
  });
  return { _id, name, slug: name.toLowerCase().replace(/\W+/g, "-") };
}

export async function makeProduct(seller: UserDoc, category: Awaited<ReturnType<typeof makeCategory>>, extra: Partial<ProductDoc> = {}) {
  const n = ++count;
  const priceUsd = extra.priceUsd ?? 2000;
  const product: ProductDoc = {
    _id: new ObjectId(), name: `Product ${n}`, slug: `product-${n}`, shortDescription: "A product used by the tests",
    description: "A product used by the tests", sellerId: seller._id, sellerName: seller.store!.name, sellerSlug: seller.store!.slug,
    categoryId: category._id, categoryName: category.name, categorySlug: category.slug, object: "tiles", tags: ["test"], software: [],
    priceUsd, discountUsd: null, finalUsd: extra.discountUsd ?? priceUsd, thumbnail: "https://example.com/a.png", previews: [],
    file: { storageKey: `products/${seller._id}/secret/file.zip`, fileName: "file.zip", type: "ZIP", size: 1000 },
    theme: { hue: 200 }, status: "approved", totalSales: 0, ratingAvg: 0, ratingCount: 0, updates: [], createdAt: new Date(), updatedAt: new Date(),
    ...extra,
  };
  await products.insertOne(product);
  return product;
}

/** Stands in for Stripe and SSLCommerz. `says` is what they answer when the API asks about a payment. */
export const fake = { says: {} as Partial<GatewayAnswer>, opened: [] as { tran: string; amount: number; currency: string }[] };
for (const name of ["stripe", "sslcommerz"] as const) {
  gateways[name] = {
    ready: () => true,
    open: async (payment) => {
      fake.opened.push({ tran: payment.transactionId, amount: payment.amount, currency: payment.currency });
      return { url: `https://pay.example.com/${name}`, ref: `ref-${payment.transactionId}` };
    },
    check: async (payment) => ({ state: "open", amount: payment.amount, currency: payment.currency, result: "TEST", ...fake.says }),
  };
}

/** Checks out and returns the transaction ID, before anything is paid. */
export async function openPayment(user: UserDoc, body: object, headers?: Record<string, string>) {
  const res = await call("post", "/checkout", user, body, headers);
  if (res.status !== 201) throw new Error(JSON.stringify(res.body));
  return fake.opened.at(-1)!;
}
export async function buy(user: UserDoc, product: ProductDoc) {
  const { tran } = await openPayment(user, { productId: product._id.toString() });
  fake.says = { state: "paid" };
  await call("get", `/payments/stripe/return?tran_id=${tran}`);
  fake.says = {};
  return tran;
}
