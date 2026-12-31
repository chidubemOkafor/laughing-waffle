import { prisma } from "../db.js";
import { getPaystackConfigError, paystack } from "./paystack.js";
import { runSubscriptionLifecycle } from "./lifecycle.js";
import { applyFullRefund, processPayment, syncSubscription } from "./subscriptions.js";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const RUN_EVERY = 10 * MINUTE;

/**
 * Pulls from Paystack what webhooks would have pushed: checkouts paid after the
 * browser was closed, renewals, failed charges, cancellations and refunds. Billing works
 * with this alone, so the webhook is optional (a Paystack account has only one
 * webhook URL, and another product may own it).
 */
export async function reconcileBilling(now = Date.now()) {
  if (getPaystackConfigError()) return;
  const ago = (ms: number) => new Date(now - ms);

  // Leave the browser's own return a couple of minutes to finish first.
  const checkouts = await prisma.billingTransaction.findMany({
    where: { kind: "checkout", status: "pending", createdAt: { gt: ago(3 * DAY), lt: ago(2 * MINUTE) } },
    select: { reference: true }
  });
  for (const { reference } of checkouts) {
    await attempt(`checkout ${reference}`, () => processPayment(reference));
  }

  await attempt("refunds", () => applyRefunds(ago(30 * DAY)));

  const due = await prisma.subscription.findMany({
    where: {
      status: { in: ["active", "past_due"] },
      OR: [
        { subscriptionCode: null },
        { currentPeriodEnd: { lte: new Date(now) }, updatedAt: { lt: ago(HOUR) } },
        { updatedAt: { lt: ago(6 * HOUR) } }
      ]
    }
  });
  for (const subscription of due) {
    await attempt(`subscription ${subscription.id}`, async () => {
      if (subscription.customerId) await recordRenewals(subscription.customerId, ago(35 * DAY));
      await syncSubscription(await prisma.subscription.findUniqueOrThrow({ where: { id: subscription.id } }));
    });
  }
}

async function recordRenewals(customerId: number, from: Date) {
  const paid = await paystack.listCustomerPayments(customerId, from);
  const recorded = await prisma.billingTransaction.findMany({
    where: { reference: { in: paid.map((item) => item.reference) } },
    select: { reference: true }
  });
  const known = new Set(recorded.map((item) => item.reference));
  // Payments for another product on the same Paystack account are ignored by plan code.
  for (const { reference } of paid) {
    if (!known.has(reference)) await processPayment(reference);
  }
}

/** Partial refunds leave Pro on; refunds for other products match no payment of ours. */
async function applyRefunds(from: Date) {
  const refunds = [];
  for (let page = 1; ; page += 1) {
    const batch = await paystack.listRefunds(from, page);
    refunds.push(...batch);
    if (batch.length < 100) break;
  }

  const totals = new Map<string, { refunded: number; paid: number }>();
  for (const item of refunds) {
    if (item.status !== "processed") continue;
    const refunded = (totals.get(item.transaction_reference)?.refunded ?? 0) + item.amount;
    totals.set(item.transaction_reference, { refunded, paid: item.transaction_amount });
  }
  for (const [reference, { refunded, paid }] of totals) {
    if (refunded >= paid) await attempt(`refund ${reference}`, () => applyFullRefund(reference));
  }
}

/** One failure must not stop the rest; the next run tries again. */
async function attempt(label: string, run: () => Promise<unknown>) {
  try {
    await run();
  } catch (error) {
    console.error(`Billing sync failed for ${label}:`, error);
  }
}

export function startBillingSync() {
  const run = async () => {
    await attempt("this run", () => reconcileBilling());
    await attempt("emails and plan changes", () => runSubscriptionLifecycle());
    setTimeout(run, RUN_EVERY).unref();
  };
  void run();
}
