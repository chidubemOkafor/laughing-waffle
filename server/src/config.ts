import { config as loadEnv } from "dotenv";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = dirname(fileURLToPath(import.meta.url));
const envPath = [resolve(currentDir, "../.env"), resolve(currentDir, "../../.env")].find((path) =>
  existsSync(path)
);

loadEnv(envPath ? { path: envPath } : undefined);

const clientOrigins = (process.env.CLIENT_ORIGIN ?? "http://127.0.0.1:3000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

export const config = {
  port: Number(process.env.PORT ?? 4000),
  clientOrigins,
  primaryClientOrigin: clientOrigins[0],
  sessionCookieName: process.env.SESSION_COOKIE_NAME ?? "laughingwaffle_session",
  sessionTtlDays: Number(process.env.SESSION_TTL_DAYS ?? 30),
  resendApiKey: process.env.RESEND_API_KEY ?? "",
  emailFrom: process.env.EMAIL_FROM ?? "LaughingWaffle <onboarding@resend.dev>",
  emailSendTimeoutMs: Number(process.env.EMAIL_SEND_TIMEOUT_MS ?? 10000),
  emailVerificationTtlMinutes: Number(process.env.EMAIL_VERIFICATION_TTL_MINUTES ?? 10),
  passwordResetTtlMinutes: Number(process.env.PASSWORD_RESET_TTL_MINUTES ?? 30),
  apiRateLimitWindowMs: Number(process.env.API_RATE_LIMIT_WINDOW_MS ?? 15 * 60 * 1000),
  apiRateLimitMax: Number(process.env.API_RATE_LIMIT_MAX ?? 300),
  authRateLimitWindowMs: Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS ?? 15 * 60 * 1000),
  authRateLimitMax: Number(process.env.AUTH_RATE_LIMIT_MAX ?? 20),
  emailRateLimitWindowMs: Number(process.env.EMAIL_RATE_LIMIT_WINDOW_MS ?? 60 * 60 * 1000),
  emailRateLimitMax: Number(process.env.EMAIL_RATE_LIMIT_MAX ?? 5),
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME ?? "",
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY ?? "",
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET ?? "",
  // "test" unless explicitly switched, so live keys can never be used by accident.
  paystackMode: process.env.PAYSTACK_MODE === "live" ? ("live" as const) : ("test" as const),
  paystackSecretKey: process.env.PAYSTACK_SECRET_KEY ?? "",
  paystackPlanMonthly: process.env.PAYSTACK_PLAN_MONTHLY ?? "",
  paystackPlanAnnual: process.env.PAYSTACK_PLAN_ANNUAL ?? "",
  // Prices are set in USD and charged in naira at this rate.
  ngnPerUsd: Number(process.env.NGN_PER_USD ?? 0),
  paystackBaseUrl: process.env.PAYSTACK_BASE_URL ?? "https://api.paystack.co"
};

export const allowedOrigins = new Set([...clientOrigins, "http://localhost:3000", "http://127.0.0.1:3000"]);
