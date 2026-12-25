import { createHash, randomBytes, scryptSync } from "node:crypto";
import { ObjectId, type Collection, type Document } from "mongodb";
import { categories, closeDatabase, db, orders, payments, products, reviews, sessions, users } from "../config/database.js";
import { env } from "../config/env.js";
import { createIndexes } from "../config/indexes.js";
import { deleteFile, storeFile } from "../integrations/blob.js";
import { slugify } from "../lib/ids.js";
import { fromUsd, splitSale } from "../lib/money.js";
import type { CategoryDoc, OrderDoc, PaymentDoc, ProductDoc, ReviewDoc, Role, UserDoc } from "../types.js";
import { buyerList, categoryList, sellerList } from "./demo-data.js";
import { describe, getFile } from "./demo-files.js";
import { pictureList } from "./demo-pictures.js";
import { productList } from "./demo-products.js";

/**
 * Fills the shop with real, openly licensed products and sample orders. Every record has a
 * fixed ID and `demo: true`, so running it again changes nothing else, and `--clear` removes only this data.
 */
const accounts = db.collection("account");
const { ADMIN_EMAIL, ADMIN_PASSWORD, DEMO_PASSWORD } = process.env;

const id = (key: string) => new ObjectId(createHash("md5").update(`martique:${key}`).digest("hex").slice(0, 24));
const DAY = 86_400_000;
const now = Date.now();
const ago = (days: number) => new Date(now - days * DAY);
let state = 20261223;
const random = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

async function save<T extends { _id: ObjectId }>(collection: Collection<T>, docs: T[]) {
  await collection.bulkWrite(
    docs.map((doc) => ({
      replaceOne: { filter: { _id: doc._id } as never, replacement: { ...doc, demo: true } as never, upsert: true },
    })),
  );
}

/** The same password format Better Auth uses, so demo accounts log in like any other. */
function hash(password: string) {
  const salt = randomBytes(16).toString("hex");
  const key = scryptSync(password.normalize("NFKC"), salt, 64, { N: 16384, r: 16, p: 1, maxmem: 128 * 16384 * 16 * 2 });
  return `${salt}:${key.toString("hex")}`;
}
async function setPassword(userId: ObjectId, password: string) {
  await accounts.updateOne(
    { userId, providerId: "credential" },
    {
      $set: { password: hash(password), updatedAt: new Date() },
      $setOnInsert: { accountId: userId.toString(), createdAt: new Date() },
    },
    { upsert: true },
  );
}

async function clear() {
  const demo = { demo: true } as Document;
  const [people, files] = await Promise.all([
    users.find(demo).project<{ _id: ObjectId }>({ _id: 1 }).toArray(),
    products.find(demo).project<{ file: ProductDoc["file"] }>({ file: 1 }).toArray(),
  ]);
  const userId = { $in: people.map((person) => person._id) };
  await Promise.all(files.map(({ file }) => deleteFile(file.storageKey)));
  await Promise.all([accounts.deleteMany({ userId }), sessions.deleteMany({ userId })]);
  await Promise.all([users, products, orders, payments, reviews].map((c) => (c as unknown as Collection).deleteMany(demo)));
  console.info(`Removed the sample data (${people.length} accounts, ${files.length} products). Categories stay.`);
}

async function seed() {
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD || !DEMO_PASSWORD) {
    throw new Error("Set ADMIN_EMAIL, ADMIN_PASSWORD and DEMO_PASSWORD in .env first.");
  }
  await createIndexes();

  const categoryDocs: CategoryDoc[] = categoryList.map((category, index) => ({
    _id: id(`category:${category.slug}`),
    ...category,
    order: index + 1,
    active: true,
    coupons: [],
    createdAt: ago(400),
  }));
  const coupon = (code: string, percent: number) => ({
    code, percent, active: true, usageLimit: 200, usedCount: 0, expiresAt: new Date(now + 180 * DAY), createdAt: ago(20),
  });
  categoryDocs[0]!.coupons.push(coupon("SITE15", 15));
  categoryDocs[2]!.coupons.push(coupon("READ20", 20));
  await save(categories, categoryDocs);

  const person = (key: string, name: string, email: string, role: Role, days: number): UserDoc => ({
    _id: id(`user:${key}`), name, email, emailVerified: false, image: null, role, status: "active", createdAt: ago(days), updatedAt: ago(days),
  });
  const sellers = sellerList.map((s, index): UserDoc => ({
    ...person(s.email, s.name, s.email, "seller", 395 - index * 8),
    bio: s.about.split(". ")[0] + ".",
    sellerApplication: {
      storeName: s.store, storeDescription: s.about, focus: s.focus, status: "approved",
      submittedAt: ago(394 - index * 8), decidedAt: ago(393 - index * 8),
    },
    store: { slug: slugify(s.store), name: s.store, description: s.about, contactEmail: s.email, verified: s.verified },
    ...(s.verified || index === 2
      ? { verification: {
          legalName: s.name, country: index % 3 ? "Germany" : "Bangladesh", proofUrl: "https://example.com/portfolio",
          status: s.verified ? ("approved" as const) : ("pending" as const),
          submittedAt: ago(s.verified ? 300 : 2), ...(s.verified && { decidedAt: ago(298) }),
        } }
      : {}),
  }));
  const buyers = buyerList.map(([name, email], index) => person(email, name, email, "buyer", 380 - index * 24));
  buyers[6]!.sellerApplication = {
    storeName: "Paper Crane Goods", storeDescription: "Printable planners and gentle stationery, drawn by hand in Kyoto and cleaned up on screen.",
    portfolioUrl: "https://example.com/paper-crane", focus: "Printables", status: "pending", submittedAt: ago(1),
  };
  buyers[9]!.sellerApplication = {
    storeName: "Kolpo Motion", storeDescription: "Short looping animations and title cards for people who make videos about ordinary things.",
    portfolioUrl: "https://example.com/kolpo", focus: "Motion graphics", status: "pending", submittedAt: ago(3),
  };
  buyers[12]!.sellerApplication = {
    storeName: "Best Deals 24", storeDescription: "All kinds of digital files at the best price for every need and every customer.",
    focus: "Everything", status: "rejected", reason: "We couldn't find any work of your own. Please apply again with a portfolio link.",
    submittedAt: ago(30), decidedAt: ago(28),
  };
  await save(users, [...sellers, ...buyers]);

  const existing = await users.findOne({ email: ADMIN_EMAIL.toLowerCase() });
  const admin = existing ?? person("admin", "Martique Admin", ADMIN_EMAIL.toLowerCase(), "admin", 400);
  if (existing) await users.updateOne({ _id: admin._id }, { $set: { role: "admin", status: "active" } });
  else await users.insertOne(admin);
  await setPassword(admin._id, ADMIN_PASSWORD);
  await Promise.all([...sellers, ...buyers].map((user) => setPassword(user._id, DEMO_PASSWORD)));

  // Products. Files are kept from the last run unless --files is given.
  const old = await products.find({ demo: true } as Document).toArray();
  const known = new Map(old.map((p) => [p._id.toString(), p]));
  const productDocs: ProductDoc[] = [];
  const makeProduct = async (index: number) => {
    const item = productList[index]!;
    const category = categoryDocs[item.category]!;
    const seller = sellers[item.seller]!;
    const _id = id(`product:${item.name}`);
    let file = process.argv.includes("--files") ? undefined : known.get(_id.toString())?.file;
    if (!file) {
      const type = item.source.kind === "epub" ? "epub" : "zip";
      const fileName = `${slugify(item.version ? `${item.name} ${item.version}` : item.name)}.${type}`;
      const storageKey = `products/${seller._id}/sample/${fileName}`;
      const body = await getFile(item);
      await storeFile(storageKey, body);
      file = { storageKey, fileName, type: type.toUpperCase(), size: body.length };
    }
    const [thumbnail, ...previews] = pictureList[item.key]!;
    const created = item.status ? ago(index % 5) : ago(370 - ((index * 53) % 350));
    productDocs[index] = {
      _id, name: item.name, slug: slugify(item.name), shortDescription: item.short, description: describe(item),
      sellerId: seller._id, sellerName: seller.store!.name, sellerSlug: seller.store!.slug,
      categoryId: category._id, categoryName: category.name, categorySlug: category.slug, object: category.object,
      tags: item.tags, software: item.software,
      priceUsd: item.price, discountUsd: item.sale ?? null, finalUsd: item.sale ?? item.price,
      thumbnail: thumbnail!, previews: previews.length ? previews : [thumbnail!], ...(item.demoUrl && { demoUrl: item.demoUrl }), file, theme: { hue: item.hue },
      status: item.status ?? "approved", ...(item.reason && { rejectionReason: item.reason }),
      totalSales: 0, ratingAvg: 0, ratingCount: 0,
      updates: [{ version: item.version ?? "1.0", note: item.version ? "The original release, unchanged" : "First release", date: created }],
      createdAt: created, updatedAt: created,
    };
    process.stdout.write(".");
  };
  const waiting = productList.map((_, index) => index);
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let index = waiting.shift(); index !== undefined; index = waiting.shift()) await makeProduct(index);
  }));

  // A year of orders that grows month by month. Nobody buys the same product twice.
  // The first buyer is the account people try the shop with, so there has to be plenty left for them to buy.
  const owned = new Set<string>();
  const shelf = new Map<UserDoc, number>();
  const hasRoom = (buyer: UserDoc) => (shelf.get(buyer) ?? 0) < (buyer === buyers[0] ? 8 : 18);
  const orderDocs: OrderDoc[] = [];
  const paymentDocs: PaymentDoc[] = [];
  const reviewDocs: ReviewDoc[] = [];
  const comments = new Map(productList.map((item) => [slugify(item.name), [...(item.reviews ?? [])]]));
  for (let n = 0; n < 130; n++) {
    const daysAgo = 360 * (1 - Math.sqrt((n + random()) / 130)) + 0.2;
    const when = ago(daysAgo);
    const choices = buyers.filter((buyer) => buyer.createdAt < when && hasRoom(buyer));
    const buyer = choices[Math.floor(random() ** (n % 3 ? 1 : 2) * choices.length)];
    if (!buyer) continue;
    const available = productDocs
      .filter((p) => p.status === "approved" && p.createdAt < when && !owned.has(`${buyer._id}${p._id}`))
      .sort((a, b) => ((a.theme.hue * 7) % 31) * random() - ((b.theme.hue * 7) % 31) * random());
    const picked = available.slice(0, random() < 0.62 ? 1 : random() < 0.75 ? 2 : 3);
    if (!picked.length) continue;
    const local = buyers.indexOf(buyer) % 2 === 0;
    const currency = local ? ("BDT" as const) : ("USD" as const);
    const outcome = n % 14 === 9 ? ("cancelled" as const) : n % 23 === 11 ? ("failed" as const) : ("paid" as const);
    const items = picked.map((p) => ({
      productId: p._id, name: p.name, slug: p.slug, thumbnail: p.thumbnail, sellerId: p.sellerId, sellerName: p.sellerName, quantity: 1 as const,
      listUsd: p.priceUsd, discountUsd: p.priceUsd - p.finalUsd, finalUsd: p.finalUsd, ...splitSale(p.finalUsd),
      downloadCount: outcome === "paid" ? 1 + Math.floor(random() * 3) : 0,
      ...(outcome === "paid" && { lastDownloadedAt: new Date(when.getTime() + 4 * 60_000) }),
    }));
    const subtotal = items.reduce((sum, item) => sum + fromUsd(item.listUsd, currency), 0);
    const total = items.reduce((sum, item) => sum + fromUsd(item.finalUsd, currency), 0);
    const code = createHash("md5").update(`order${n}`).digest("hex").toUpperCase();
    const owner = { id: buyer._id, name: buyer.name, email: buyer.email };
    const order: OrderDoc = {
      _id: id(`order:${n}`), orderNo: `MQ-${code.slice(0, 8)}`, buyer: owner, items, currency,
      fxRate: local ? env.USD_BDT_RATE : 1, subtotal, discount: subtotal - total, total,
      totalUsd: items.reduce((sum, item) => sum + item.finalUsd, 0),
      paymentStatus: outcome, orderStatus: outcome === "paid" ? "completed" : outcome,
      ...(outcome === "paid" && { paidAt: when }), createdAt: when,
    };
    orderDocs.push(order);
    paymentDocs.push({
      _id: id(`payment:${n}`), transactionId: `TXN-${code.slice(8, 26)}`, orderId: order._id, orderNo: order.orderNo, buyer: owner,
      gateway: local ? "sslcommerz" : "stripe", amount: total, currency, status: outcome,
      validation: { result: outcome === "paid" ? "SAMPLE" : outcome.toUpperCase() }, validatedAt: when, createdAt: when,
    });
    if (outcome !== "paid") continue;
    shelf.set(buyer, (shelf.get(buyer) ?? 0) + picked.length);
    for (const product of picked) {
      owned.add(`${buyer._id}${product._id}`);
      product.totalSales++;
      const comment = random() < 0.5 ? comments.get(product.slug)!.shift() : undefined;
      if (!comment) continue;
      const written = new Date(Math.min(when.getTime() + (2 + random() * 6) * DAY, now - 3_600_000));
      reviewDocs.push({
        _id: id(`review:${buyer.email}:${product.slug}`), productId: product._id, productName: product.name, productSlug: product.slug,
        sellerId: product.sellerId, orderId: order._id, buyerId: buyer._id, buyerName: buyer.name, buyerImage: null,
        rating: comment[0], comment: comment[1], removed: false, createdAt: written, updatedAt: written,
      });
      product.ratingAvg = (product.ratingAvg * product.ratingCount + comment[0]) / ++product.ratingCount;
    }
  }
  for (const product of productDocs) product.ratingAvg = Math.round(product.ratingAvg * 10) / 10;

  const spare = productDocs.filter((p) => p.status === "approved" && !owned.has(`${buyers[0]!._id}${p._id}`));
  buyers[0]!.wishlist = spare.slice(0, 3).map((p) => ({ productId: p._id, addedAt: ago(2) }));
  buyers[0]!.recentlyViewed = spare.slice(2, 8).map((p) => p._id);
  await save(users, [buyers[0]!]);
  await save(products, productDocs);
  // A review by a buyer who used the demo account themselves is kept.
  await Promise.all([save(orders, orderDocs), save(payments, paymentDocs)]);
  await reviews.deleteMany({ demo: true } as Document);
  await save(reviews, reviewDocs);

  // Last, whatever an older version of this sample left behind. The shop is never empty in between.
  const outdated = (docs: { _id: ObjectId }[]) => ({ demo: true, _id: { $nin: docs.map((doc) => doc._id) } }) as Document;
  const gone = old.filter((p) => !productDocs.some((doc) => doc._id.equals(p._id)));
  const goneIds = gone.map((p) => p._id);
  await Promise.all([products, orders, payments].map((c, index) => (c as unknown as Collection).deleteMany(outdated([productDocs, orderDocs, paymentDocs][index]!))));
  const lists = { cart: { productId: { $in: goneIds } }, wishlist: { productId: { $in: goneIds } }, recentlyViewed: { $in: goneIds } };
  await (users as unknown as Collection).updateMany({}, { $pull: lists } as Document);
  const kept = new Set(productDocs.map((p) => p.file.storageKey));
  await Promise.all(old.filter((p) => !kept.has(p.file.storageKey)).map(({ file }) => deleteFile(file.storageKey)));
  console.info(`\n${productDocs.length} products, ${orderDocs.length} orders, ${reviewDocs.length} reviews, ${sellers.length} sellers, ${buyers.length} buyers. ${gone.length} outdated products removed.`);
}

await (process.argv.includes("--clear") ? clear() : seed()).finally(closeDatabase);
