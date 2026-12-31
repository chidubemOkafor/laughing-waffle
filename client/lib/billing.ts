import type { BillingInterval } from "@/lib/plans";

export type BillingState = {
  configured: boolean;
  testMode: boolean;
  /** What checkout will charge, in the smallest currency unit. */
  charge: { currency: string; monthly: number; annual: number } | null;
  plan: "free" | "starter" | "pro";
  subscription: {
    status: "active" | "past_due" | "non_renewing" | "cancelled";
    interval: BillingInterval;
    currentPeriodEnd: string;
    cardBrand: string | null;
    cardLast4: string | null;
    entitled: boolean;
    /** The renewal has not been paid: new posts are on hold. */
    paymentDue: boolean;
    /** Pro given for free, so there is no price to show. */
    complimentary: boolean;
  } | null;
  payments: Array<{
    reference: string;
    interval: BillingInterval;
    amount: number;
    currency: string;
    paidAt: string;
  }>;
};

/** Window event telling the sidebar usage card to reload after an upgrade. */
export const planChangedEvent = "laughingwaffle:plan-changed";

export function formatMoney(cents: number, currency: string) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2
  }).format(cents / 100);
}

export function formatBillingDate(value: string) {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}
