import { config } from "../config.js";

export const planLimits = {
  free: {
    projects: 1,
    posts: 25,
    apiRequests: 1000,
    imageStorageBytes: 250 * 1024 * 1024
  },
  starter: {
    projects: 5,
    posts: 1000,
    apiRequests: 50000,
    imageStorageBytes: 10 * 1024 * 1024 * 1024
  },
  pro: {
    projects: 25,
    posts: 10000,
    apiRequests: 500000,
    imageStorageBytes: 100 * 1024 * 1024 * 1024
  }
} as const;

export type PlanName = keyof typeof planLimits;

export function normalizePlan(plan: string | null | undefined): PlanName {
  return plan === "starter" || plan === "pro" ? plan : "free";
}

export function getBillingPeriodStart() {
  const date = new Date();
  date.setUTCDate(1);
  date.setUTCHours(0, 0, 0, 0);
  return date;
}

export type BillingInterval = "monthly" | "annual";

/** What Pro costs, in US dollars. Shown on the site; the charge itself is in naira. */
export const proPricing = {
  monthly: { usd: 30, paystackInterval: "monthly", months: 1 },
  annual: { usd: 300, paystackInterval: "annually", months: 12 }
} as const;

export const chargeCurrency = "NGN";

/** Naira equivalent of the USD price in kobo, rounded to a whole naira. */
export function getChargeAmount(interval: BillingInterval) {
  return Math.round(proPricing[interval].usd * config.ngnPerUsd) * 100;
}

export function addMonths(date: Date, months: number) {
  const result = new Date(date);
  const day = result.getUTCDate();
  result.setUTCMonth(result.getUTCMonth() + months);
  // 31 Jan + 1 month should be 28/29 Feb, not 3 Mar.
  if (result.getUTCDate() !== day) result.setUTCDate(0);
  return result;
}
