import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    env: {
      NODE_ENV: "test",
      MONGODB_URI: "mongodb://127.0.0.1:27017",
      MONGODB_DB_NAME: "martique_test",
      CLIENT_ORIGIN: "http://localhost:3000",
      USD_BDT_RATE: "122",
    },
  },
});
