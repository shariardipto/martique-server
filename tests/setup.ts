import { randomBytes } from "node:crypto";
import { afterAll, vi } from "vitest";

// Every test file gets a database of its own, on the MongoDB from .env, and removes it afterwards.
const name = `martique_test_${randomBytes(5).toString("hex")}`;
process.env.MONGODB_DB_NAME = name;

vi.mock("../src/integrations/blob.js", async (original) => ({
  ...(await original<typeof import("../src/integrations/blob.js")>()),
  temporaryLink: async () => "https://files.example.com/one-minute-link",
  deleteFile: async () => undefined,
  inspectUpload: async (sellerId: string, storageKey: string) => {
    if (!storageKey.startsWith(`products/${sellerId}/`)) throw new Error("Not this seller's file");
    return { storageKey, fileName: "file.zip", type: "ZIP", size: 1000 };
  },
}));

afterAll(async () => {
  const { closeDatabase, db } = await import("../src/config/database.js");
  // The app's own login may not drop a database. An empty one disappears by itself.
  if (db.databaseName === name) await Promise.all((await db.collections()).map((collection) => collection.drop()));
  await closeDatabase();
});
