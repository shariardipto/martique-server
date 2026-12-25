import { attachDatabasePool } from "@vercel/functions";
import { MongoClient, type ClientSession, type Collection, type Db } from "mongodb";
import type { CategoryDoc, CreatorChoice, OrderDoc, PaymentDoc, ProductDoc, ReviewDoc, UserDoc } from "../types.js";
import { env } from "./env.js";

const client = new MongoClient(env.MONGODB_URI, {
  appName: "martique-api",
  maxPoolSize: 10,
  // Without this, a connection nobody uses stays open for good, and the free cluster has room for 500.
  maxIdleTimeMS: process.env.VERCEL ? 5_000 : 60_000,
  serverSelectionTimeoutMS: 8_000,
});

// Lets Vercel close idle connections before it suspends an instance.
if (process.env.VERCEL) attachDatabasePool(client);

export const db: Db = client.db(env.MONGODB_DB_NAME);

export const users: Collection<UserDoc> = db.collection("users");
export const sessions = db.collection("session");
export const categories: Collection<CategoryDoc> = db.collection("categories");
export const products: Collection<ProductDoc> = db.collection("products");
export const orders: Collection<OrderDoc> = db.collection("orders");
export const payments: Collection<PaymentDoc> = db.collection("payments");
export const reviews: Collection<ReviewDoc> = db.collection("reviews");
export const settings: Collection<CreatorChoice> = db.collection("settings");

/** Runs `work` in one transaction: either every write happens or none do. */
export function inTransaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
  return client.withSession((session) => session.withTransaction(() => work(session)));
}

/**
 * The driver never replaces a connection that failed to open, and `connect()` does.
 * Once connected it returns straight away, so every request can call it.
 */
export const openDatabase = () => client.connect().catch(() => client.connect());

export const closeDatabase = () => client.close();
