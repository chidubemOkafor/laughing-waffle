import type { Subscription, Workspace } from "@prisma/client";
import { prisma } from "../db.js";
import {
  getIntervalForPlanCode,
  getTransactionPlanCode,
  paystack,
  type PaystackSubscription,
  type PaystackTransaction
} from "./paystack.js";
import {
  addMonths,
  normalizePlan,
  proPricing,
  type BillingInterval,
  type PlanName
} from "./plans.js";

/** Renewals can settle late; keep Pro on for a few days before downgrading. */
const GRACE_MS = 3 * 24 * 60 * 60 * 1000;
const SETTLE_MS = 24 * 60 * 60 * 1000;

export type SubscriptionStatus = "active" | "past_due" | "non_renewing" | "cancelled";

export function isEntitled(subscription: Pick<Subscription, "status" | "currentPeriodEnd">, now = new Date()) {
  const willRenew = subscription.status === "active" || subscription.status === "past_due";
  return subscription.currentPeriodEnd.getTime() + (willRenew ? GRACE_MS : 0) > now.getTime();
}

export function getGraceEnd(subscription: Pick<Subscription, "currentPeriodEnd">) {
  return new Date(subscription.currentPeriodEnd.getTime() + GRACE_MS);
}

/**
 * Still Pro, but the renewal has not been paid. A renewal that has not been
 * reported yet gets a day, so paying customers are never held up by a delay.
 */
export function isPaymentOverdue(subscription: Pick<Subscription, "status" | "currentPeriodEnd">, now = new Date()) {
  if (!isEntitled(subscription, now)) return false;
  if (subscription.status === "past_due") return true;
  return subscription.status === "active" && subscription.currentPeriodEnd.getTime() + SETTLE_MS < now.getTime();
}

/** A paid subscription grants Pro; otherwise the plan stored on the workspace applies. */
export function resolvePlan(storedPlan: string, subscription: Subscription | null): PlanName {
  return subscription && isEntitled(subscription) ? "pro" : normalizePlan(storedPlan);
}

export async function getEffectivePlan(workspace: Pick<Workspace, "id" | "plan">) {
  const subscription = await prisma.subscription.findUnique({ where: { workspaceId: workspace.id } });
  return resolvePlan(workspace.plan, subscription);
}

function mapStatus(status: string): SubscriptionStatus {
  if (status === "active") return "active";
  if (status === "attention") return "past_due";
  if (status === "non-renewing") return "non_renewing";
  return "cancelled";
}

/**
 * Plan codes this workspace may be billed on: today's plans, plus any it checked
 * out with before. Changing the exchange rate means new plans, but existing
 * subscribers stay on their old one at their old naira price.
 */
async function getWorkspacePlans(workspaceId: string) {
  const checkouts = await prisma.billingTransaction.findMany({
    where: { workspaceId, kind: "checkout" },
    distinct: ["planCode"],
    select: { planCode: true, interval: true }
  });
  const past = new Map(checkouts.map((item) => [item.planCode, item.interval as BillingInterval]));
  return (planCode: string | null) => getIntervalForPlanCode(planCode) ?? (planCode ? past.get(planCode) : null) ?? null;
}

/**
 * Copies the customer's current Paystack subscription onto our row. Always
 * reads live state, so duplicate or out-of-order webhooks are harmless.
 * If a customer paid through two checkouts, only the newest keeps renewing.
 */
export async function syncSubscription(local: Subscription): Promise<Subscription> {
  if (!local.customerId) return local;

  const getInterval = await getWorkspacePlans(local.workspaceId);
  const remote = (await paystack.listCustomerSubscriptions(local.customerId))
    .filter(
      (item) =>
        item.customer.customer_code === local.customerCode && getInterval(item.plan.plan_code) !== null
    )
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  const renewing = remote.filter((item) => item.status === "active" || item.status === "attention");
  const current: PaystackSubscription | undefined =
    renewing[0] ?? remote.find((item) => item.subscription_code === local.subscriptionCode) ?? remote[0];

  // Paystack creates the subscription shortly after the charge; it may not exist yet.
  if (!current) return local;

  for (const duplicate of renewing.slice(1)) {
    console.warn(`Disabling duplicate Paystack subscription ${duplicate.subscription_code}`);
    await paystack.disableSubscription(duplicate.subscription_code, duplicate.email_token);
  }

  const status = mapStatus(current.status);
  const isKnown = current.subscription_code === local.subscriptionCode;

  // A just-paid checkout must not be overwritten by an older, ended or unpaid subscription.
  if (!isKnown && status !== "active" && local.status === "active") return local;

  // Only an active subscription's next payment date marks time that was paid for.
  const nextPayment = status === "active" && current.next_payment_date ? new Date(current.next_payment_date) : null;
  // Paystack may bill a little earlier than our estimate (it moves the 29th-31st to the
  // 28th), so show its date. On a different plan it may be an old subscription: only extend.
  const isPaystackDate =
    nextPayment !== null &&
    (nextPayment > local.currentPeriodEnd || (current.plan.plan_code === local.planCode && nextPayment > new Date()));

  return prisma.subscription.update({
    where: { id: local.id },
    data: {
      status,
      interval: getInterval(current.plan.plan_code) ?? local.interval,
      planCode: current.plan.plan_code,
      subscriptionCode: current.subscription_code,
      cardBrand: current.authorization?.brand?.trim() || local.cardBrand,
      cardLast4: current.authorization?.last4 || local.cardLast4,
      currentPeriodEnd: isPaystackDate ? nextPayment : local.currentPeriodEnd
    }
  });
}

export async function trySyncSubscription(local: Subscription) {
  try {
    return await syncSubscription(local);
  } catch (error) {
    console.error("Paystack subscription sync failed:", error);
    return local;
  }
}

export type PaymentOutcome = "success" | "pending" | "failed" | "ignored";

/** Verifies a reference with Paystack and, if it was paid in full, grants access exactly once. */
export async function processPayment(reference: string): Promise<PaymentOutcome> {
  const known = await prisma.billingTransaction.findUnique({ where: { reference } });
  if (known?.status === "success") return "success";
  if (known?.status === "refunded") return "failed";

  const payment = await paystack.verifyTransaction(reference);

  if (payment.reference !== reference) return "ignored";
  if (payment.status !== "success") {
    const failed = payment.status === "failed" || payment.status === "reversed";
    if (known && failed) {
      await prisma.billingTransaction.updateMany({
        where: { reference, status: { not: "success" } },
        data: { status: "failed" }
      });
    }
    return failed ? "failed" : "pending";
  }

  const paidPlanCode = getTransactionPlanCode(payment);
  const existing = await prisma.subscription.findUnique({
    where: { customerCode: payment.customer.customer_code }
  });
  // Checkouts are matched by the reference we issued; renewals by Paystack customer.
  const workspaceId = known?.workspaceId ?? existing?.workspaceId;
  const planCode = known?.planCode ?? paidPlanCode;
  if (!workspaceId || !planCode) return "ignored";

  const interval = (await getWorkspacePlans(workspaceId))(planCode);
  if (!interval) return "ignored";

  // A checkout must match what we quoted. A renewal's amount is fixed by its Paystack plan.
  if (
    known &&
    (payment.amount !== known.amount ||
      payment.currency !== known.currency ||
      (paidPlanCode !== null && paidPlanCode !== planCode))
  ) {
    console.error(`Paystack payment ${reference} does not match the expected plan, amount or currency.`);
    await prisma.billingTransaction.update({ where: { reference }, data: { status: "mismatch" } });
    return "failed";
  }

  const subscription = await recordPayment({ payment, workspaceId, planCode, interval, isCheckout: Boolean(known) });
  await trySyncSubscription(subscription);
  return "success";
}

/** A full refund of the latest payment ends Pro now and stops future charges. */
export async function applyFullRefund(reference: string) {
  const refunded = await prisma.billingTransaction.findUnique({
    where: { reference },
    include: { workspace: { include: { subscription: true } } }
  });
  if (refunded?.status !== "success") return;

  const latest = await prisma.billingTransaction.findFirst({
    where: { workspaceId: refunded.workspaceId, status: "success" },
    orderBy: { paidAt: "desc" }
  });
  const local = refunded.workspace.subscription;
  const endsAccess = local !== null && latest?.reference === reference;

  // Stop the renewal first: if Paystack fails here, nothing is saved and the next run retries.
  if (endsAccess && local.customerId) {
    const getInterval = await getWorkspacePlans(local.workspaceId);
    for (const item of await paystack.listCustomerSubscriptions(local.customerId)) {
      const isOurs = item.customer.customer_code === local.customerCode && getInterval(item.plan.plan_code) !== null;
      if (isOurs && (item.status === "active" || item.status === "attention")) {
        await paystack.disableSubscription(item.subscription_code, item.email_token);
      }
    }
  }

  await prisma.$transaction([
    prisma.billingTransaction.update({ where: { reference }, data: { status: "refunded" } }),
    ...(endsAccess
      ? [prisma.subscription.update({ where: { id: local.id }, data: { status: "cancelled", currentPeriodEnd: new Date() } })]
      : [])
  ]);
}

async function recordPayment(input: {
  payment: PaystackTransaction;
  workspaceId: string;
  planCode: string;
  interval: BillingInterval;
  isCheckout: boolean;
}) {
  const { payment, workspaceId, planCode, interval, isCheckout } = input;
  const paidAt = payment.paid_at ? new Date(payment.paid_at) : new Date();
  const paidThrough = addMonths(paidAt, proPricing[interval].months);

  return prisma.$transaction(async (tx) => {
    if (isCheckout) {
      // The webhook and the browser's return often race; only the first one applies the payment.
      const claimed = await tx.billingTransaction.updateMany({
        where: { reference: payment.reference, status: { not: "success" } },
        data: { status: "success", paidAt }
      });
      if (claimed.count === 0) {
        return tx.subscription.findUniqueOrThrow({ where: { workspaceId } });
      }
    } else {
      await tx.billingTransaction.create({
        data: {
          reference: payment.reference,
          workspaceId,
          interval,
          planCode,
          amount: payment.amount,
          currency: payment.currency,
          kind: "renewal",
          status: "success",
          paidAt
        }
      });
    }

    const previous = await tx.subscription.findUnique({ where: { workspaceId } });
    const details = {
      provider: "paystack",
      status: "active",
      interval,
      planCode,
      customerId: payment.customer.id,
      customerCode: payment.customer.customer_code,
      cardBrand: payment.authorization?.brand?.trim() || null,
      cardLast4: payment.authorization?.last4 || null,
      // A new period gets its own emails.
      reminderSentAt: null,
      finalReminderSentAt: null,
      dueSentAt: null,
      endedSentAt: null,
      currentPeriodEnd:
        previous && previous.currentPeriodEnd > paidThrough ? previous.currentPeriodEnd : paidThrough
    };

    await tx.project.updateMany({ where: { workspaceId, pausedAt: { not: null } }, data: { pausedAt: null } });

    return tx.subscription.upsert({
      where: { workspaceId },
      create: { workspaceId, ...details },
      // A new checkout creates a new Paystack subscription; sync attaches its code.
      update: isCheckout ? { ...details, subscriptionCode: null } : details
    });
  });
}
