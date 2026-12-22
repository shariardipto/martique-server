import dotenv from "dotenv";
import { z } from "zod";

// `vercel env pull` writes the file storage key to .env.local, which wins over .env.
dotenv.config({ path: [".env.local", ".env"], quiet: true });

const origin = z.url().transform((value) => new URL(value).origin);
const secret = z.string().trim().min(1).optional();

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  /** The website. Also the issuer and audience of every login token. */
  CLIENT_ORIGIN: origin.default("http://localhost:3000"),
  /** This API. Payment gateways send buyers and notifications back here. */
  SERVER_URL: origin.default("http://localhost:5000"),
  MONGODB_URI: z.string().trim().regex(/^mongodb(\+srv)?:\/\/\S+$/),
  MONGODB_DB_NAME: z.string().trim().min(1).default("martique"),
  USD_BDT_RATE: z.coerce.number().min(50).max(500).default(124.7),
  // Integrations are optional, so the API still starts when one is not set up.
  IMGBB_API_KEY: secret,
  BLOB_READ_WRITE_TOKEN: secret,
  STRIPE_SECRET_KEY: secret,
  STRIPE_WEBHOOK_SECRET: secret,
  SSLCOMMERZ_STORE_ID: secret,
  SSLCOMMERZ_STORE_PASSWORD: secret,
  SSLCOMMERZ_SANDBOX: z.enum(["true", "false"]).default("true"),
  OPENROUTER_API_KEY: secret,
  OPENROUTER_MODEL: secret,
});

const filled = Object.fromEntries(
  Object.entries(process.env).filter(([, value]) => value !== undefined && value.trim() !== ""),
);
const parsed = schema.safeParse(filled);

if (!parsed.success) {
  // Names only: values must never reach the logs.
  const names = [...new Set(parsed.error.issues.map((issue) => issue.path.join(".")))];
  throw new Error(`Invalid server configuration. Check: ${names.join(", ")}`);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === "production";
