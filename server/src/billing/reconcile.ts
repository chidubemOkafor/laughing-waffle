import { prisma } from "../db.js";
import { getPaystackConfigError, paystack } from "./paystack.js";
import { processPayment, syncSubscription } from "./subscriptions.js";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const RUN_EVERY = 10 * MINUTE;

/**
 * Pulls from Paystack what webhooks would have pushed: checkouts paid after the
 * browser was closed, renewals, failed charges and cancellations. Billing works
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
    setTimeout(run, RUN_EVERY).unref();
  };
  void run();
}
