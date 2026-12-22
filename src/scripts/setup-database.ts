import { closeDatabase } from "../config/database.js";
import { createIndexes } from "../config/indexes.js";

await createIndexes();
console.info("Database indexes are ready.");
await closeDatabase();
