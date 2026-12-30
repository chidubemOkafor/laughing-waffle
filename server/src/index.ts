import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { startBillingSync } from "./billing/reconcile.js";
import { allowedOrigins, config } from "./config.js";
import { apiRateLimiter } from "./middleware/rate-limit.js";
import { billingRouter, billingWebhookHandler } from "./routes/billing.js";
import { authRouter } from "./routes/auth.js";
import { projectsRouter } from "./routes/projects.js";
import { publicRouter } from "./routes/public.js";

const app = express();
app.set("trust proxy", 1);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error(`Origin ${origin} is not allowed by CORS.`));
    },
    credentials: true
  })
);

// Registered before express.json() and the rate limiter: the signature covers
// the raw request body, and Paystack's retries must not be throttled.
app.post("/api/billing/webhook", express.raw({ type: "*/*", limit: "1mb" }), billingWebhookHandler);

app.use(express.json());
app.use(cookieParser());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api", apiRateLimiter);

app.use(["/api/auth", "/api/projects", "/api/billing"], (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

app.use("/api/auth", authRouter);
app.use("/api/projects", projectsRouter);
app.use("/api/billing", billingRouter);
app.use("/api", publicRouter);

app.listen(config.port, () => {
  console.log(`LaughingWaffle API listening on http://127.0.0.1:${config.port}`);
  startBillingSync();
});
