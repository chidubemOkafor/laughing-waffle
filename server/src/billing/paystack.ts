import crypto from "node:crypto";
import { config } from "../config.js";
import type { BillingInterval } from "./plans.js";

export type PaystackPlan = {
  name: string;
  plan_code: string;
  amount: number;
  interval: string;
  currency: string;
};

type PaystackAuthorization = { last4?: string | null; brand?: string | null };

export type PaystackTransaction = {
  status: string;
  reference: string;
  amount: number;
  currency: string;
  paid_at: string | null;
  /** The verify endpoint returns a plan code; webhook payloads carry an object. */
  plan?: string | { plan_code?: string } | null;
  plan_object?: { plan_code?: string } | null;
  customer: { id: number; customer_code: string };
  authorization?: PaystackAuthorization | null;
};

export type PaystackSubscription = {
  status: string;
  subscription_code: string;
  email_token: string;
  next_payment_date: string | null;
  createdAt: string;
  plan: { plan_code: string };
  customer: { id: number; customer_code: string };
  authorization?: PaystackAuthorization | null;
};

export type PaystackRefund = {
  status: string;
  amount: number;
  transaction_reference: string;
  transaction_amount: number;
};

export class PaystackError extends Error {}

/** Why billing cannot run with the current environment, or null when it can. */
export function getPaystackConfigError(): string | null {
  if (!config.paystackSecretKey) return "PAYSTACK_SECRET_KEY is not set.";
  if (!config.paystackSecretKey.startsWith(`sk_${config.paystackMode}_`)) {
    return `PAYSTACK_SECRET_KEY is not a ${config.paystackMode} key but PAYSTACK_MODE is "${config.paystackMode}".`;
  }
  if (!(config.ngnPerUsd > 0) || !Number.isFinite(config.ngnPerUsd)) return "NGN_PER_USD must be a positive number.";
  if (!config.paystackPlanMonthly || !config.paystackPlanAnnual) {
    return "PAYSTACK_PLAN_MONTHLY and PAYSTACK_PLAN_ANNUAL must both be set.";
  }
  return null;
}

export function getPlanCode(interval: BillingInterval) {
  return interval === "monthly" ? config.paystackPlanMonthly : config.paystackPlanAnnual;
}

export function getIntervalForPlanCode(planCode: string | null | undefined): BillingInterval | null {
  if (!planCode) return null;
  if (planCode === config.paystackPlanMonthly) return "monthly";
  if (planCode === config.paystackPlanAnnual) return "annual";
  return null;
}

export function getTransactionPlanCode(transaction: PaystackTransaction) {
  if (typeof transaction.plan === "string" && transaction.plan) return transaction.plan;
  if (transaction.plan && typeof transaction.plan === "object" && transaction.plan.plan_code) {
    return transaction.plan.plan_code;
  }
  return transaction.plan_object?.plan_code ?? null;
}

export function isValidWebhookSignature(rawBody: Buffer, signature: string | undefined) {
  if (!config.paystackSecretKey || !signature) return false;
  const expected = Buffer.from(
    crypto.createHmac("sha512", config.paystackSecretKey).update(rawBody).digest("hex")
  );
  const received = Buffer.from(signature);
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
}

async function request<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${config.paystackBaseUrl}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${config.paystackSecretKey}`,
      "Content-Type": "application/json"
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15_000)
  });
  const payload = (await response.json().catch(() => null)) as {
    status?: boolean;
    message?: string;
    data?: T;
  } | null;

  if (!response.ok || !payload?.status) {
    throw new PaystackError(`${method} ${path} failed (${response.status}): ${payload?.message ?? "no message"}`);
  }

  return payload.data as T;
}

const segment = encodeURIComponent;

export const paystack = {
  createPlan: (input: { name: string; amount: number; interval: string; currency: string }) =>
    request<PaystackPlan>("POST", "/plan", input),
  listPlans: () => request<PaystackPlan[]>("GET", "/plan?perPage=100"),
  fetchPlan: (code: string) => request<PaystackPlan>("GET", `/plan/${segment(code)}`),
  initializeTransaction: (input: {
    email: string;
    amount: number;
    currency: string;
    plan: string;
    reference: string;
    callback_url: string;
    channels: string[];
  }) => request<{ authorization_url: string; reference: string }>("POST", "/transaction/initialize", input),
  verifyTransaction: (reference: string) =>
    request<PaystackTransaction>("GET", `/transaction/verify/${segment(reference)}`),
  listCustomerPayments: (customerId: number, from: Date) =>
    request<PaystackTransaction[]>(
      "GET",
      `/transaction?customer=${customerId}&status=success&from=${segment(from.toISOString())}&perPage=100`
    ),
  listRefunds: (from: Date, page: number) =>
    request<PaystackRefund[]>("GET", `/refund?from=${segment(from.toISOString())}&perPage=100&page=${page}`),
  listCustomerSubscriptions: (customerId: number) =>
    request<PaystackSubscription[]>("GET", `/subscription?customer=${customerId}&perPage=100`),
  disableSubscription: (code: string, token: string) =>
    request<unknown>("POST", "/subscription/disable", { code, token }),
  getManageLink: (code: string) =>
    request<{ link: string }>("GET", `/subscription/${segment(code)}/manage/link`)
};
