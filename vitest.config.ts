import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    setupFiles: ["tests/setup.ts"],
    testTimeout: 20_000,
    hookTimeout: 40_000,
    env: {
      NODE_ENV: "test",
      CLIENT_ORIGIN: "http://localhost:3000",
      USD_BDT_RATE: "122",
      // Empty on purpose: tests must never reach a real outside service.
      BLOB_READ_WRITE_TOKEN: "",
      IMGBB_API_KEY: "",
      OPENROUTER_API_KEY: "",
      SSLCOMMERZ_STORE_ID: "",
      SSLCOMMERZ_STORE_PASSWORD: "",
      STRIPE_SECRET_KEY: "",
      STRIPE_WEBHOOK_SECRET: "",
    },
  },
});
