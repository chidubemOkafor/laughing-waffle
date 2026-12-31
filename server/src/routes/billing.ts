import crypto from "node:crypto";
import { Router, type Request, type Response } from "express";
import type { Subscription } from "@prisma/client";
import { z } from "zod";
import { getSessionFromRequest } from "../auth/session.js";
import { getPaystackConfigError, getPlanCode, isValidWebhookSignature, paystack } from "../billing/paystack.js";
import { chargeCurrency, getChargeAmount, proPricing, type BillingInterval } from "../billing/plans.js";
import {
  isEntitled,
  isPaymentOverdue,
  processPayment,
  resolvePlan,
  syncSubscription,
  trySyncSubscription
} from "../billing/subscriptions.js";
import { allowedOrigins, config } from "../config.js";
import { prisma } from "../db.js";
import { sendError, sendValidationError } from "../utils/http.js";

const checkoutSchema = z.object({ interval: z.enum(["monthly", "annual"]) });
const verifySchema = z.object({ reference: z.string().trim().min(1).max(100) });

export const billingRouter = Router();

/** Resolves the caller's workspace, or answers the request and returns null. */
async function requireOwner(req: Request, res: Response) {
  const session = await getSessionFromRequest(req);
  if (!session) {
    sendError(res, 401, "Not authenticated.");
    return null;
  }

  const membership = session.user.memberships[0];
  if (!membership) {
    sendError(res, 404, "No workspace found for this account.");
    return null;
  }

  if (membership.role !== "owner") {
    sendError(res, 403, "Only the workspace owner can manage billing.");
    return null;
  }

  return { user: session.user, workspace: membership.workspace };
}

function requirePaystack(res: Response) {
  const problem = getPaystackConfigError();
  if (!problem) return true;
  console.error(`Billing is unavailable: ${problem}`);
  sendError(res, 503, "Payments are not available right now.");
  return false;
}

function sendPaystackFailure(res: Response, error: unknown) {
  console.error("Paystack request failed:", error);
  return sendError(res, 502, "We could not reach the payment provider. Please try again.");
}

function serializeSubscription(subscription: Subscription) {
  return {
    status: subscription.status,
    interval: subscription.interval,
    currentPeriodEnd: subscription.currentPeriodEnd,
    cardBrand: subscription.cardBrand,
    cardLast4: subscription.cardLast4,
    entitled: isEntitled(subscription),
    paymentDue: isPaymentOverdue(subscription),
    complimentary: subscription.provider === "manual"
  };
}

/** Refuses to charge if the plan on Paystack drifted from the naira price we display. */
async function assertPlanMatchesPrice(interval: BillingInterval) {
  const plan = await paystack.fetchPlan(getPlanCode(interval));
  if (
    plan.amount !== getChargeAmount(interval) ||
    plan.currency !== chargeCurrency ||
    plan.interval !== proPricing[interval].paystackInterval
  ) {
    throw new Error(`Paystack plan ${plan.plan_code} does not match the ${interval} price. Did NGN_PER_USD change? Run npm run paystack:plans.`);
  }
}

billingRouter.get("/", async (req, res) => {
  const owner = await requireOwner(req, res);
  if (!owner) return;

  const configured = getPaystackConfigError() === null;
  let subscription = await prisma.subscription.findUnique({ where: { workspaceId: owner.workspace.id } });

  // Catch up if a webhook was missed: no code attached yet, or the period has lapsed.
  const isStale =
    subscription &&
    subscription.status !== "cancelled" &&
    (!subscription.subscriptionCode || subscription.currentPeriodEnd <= new Date());
  if (subscription && isStale && configured) {
    subscription = await trySyncSubscription(subscription);
  }

  const transactions = await prisma.billingTransaction.findMany({
    where: { workspaceId: owner.workspace.id, status: "success" },
    orderBy: { paidAt: "desc" },
    take: 12
  });

  return res.json({
    configured,
    testMode: config.paystackMode === "test",
    charge: configured
      ? { currency: chargeCurrency, monthly: getChargeAmount("monthly"), annual: getChargeAmount("annual") }
      : null,
    plan: resolvePlan(owner.workspace.plan, subscription),
    subscription: subscription ? serializeSubscription(subscription) : null,
    payments: transactions.map((item) => ({
      reference: item.reference,
      interval: item.interval,
      amount: item.amount,
      currency: item.currency,
      paidAt: item.paidAt
    }))
  });
});

billingRouter.post("/checkout", async (req, res) => {
  const owner = await requireOwner(req, res);
  if (!owner) return;

  const parsed = checkoutSchema.safeParse(req.body);
  if (!parsed.success) return sendValidationError(res, parsed.error);
  if (!requirePaystack(res)) return;

  const existing = await prisma.subscription.findUnique({ where: { workspaceId: owner.workspace.id } });
  // An overdue customer may pay through a new checkout; sync then retires the failed subscription.
  if (existing && isEntitled(existing) && !isPaymentOverdue(existing)) {
    return sendError(res, 409, "This workspace already has an active Pro subscription.");
  }

  const { interval } = parsed.data;
  const planCode = getPlanCode(interval);
  const amount = getChargeAmount(interval);
  const reference = `lw-${crypto.randomUUID()}`;
  const origin = req.get("origin");
  const returnOrigin = origin && allowedOrigins.has(origin) ? origin : config.primaryClientOrigin;

  try {
    await assertPlanMatchesPrice(interval);

    // Saved first, so a payment can always be traced back to its workspace.
    await prisma.billingTransaction.create({
      data: { reference, workspaceId: owner.workspace.id, interval, planCode, amount, currency: chargeCurrency }
    });

    const checkout = await paystack.initializeTransaction({
      email: owner.user.email,
      amount,
      currency: chargeCurrency,
      plan: planCode,
      reference,
      callback_url: `${returnOrigin}/dashboard/billing`,
      channels: ["card"]
    });

    return res.status(201).json({ authorizationUrl: checkout.authorization_url, reference });
  } catch (error) {
    return sendPaystackFailure(res, error);
  }
});

billingRouter.post("/verify", async (req, res) => {
  const owner = await requireOwner(req, res);
  if (!owner) return;

  const parsed = verifySchema.safeParse(req.body);
  if (!parsed.success) return sendValidationError(res, parsed.error);
  if (!requirePaystack(res)) return;

  const transaction = await prisma.billingTransaction.findUnique({ where: { reference: parsed.data.reference } });
  if (!transaction || transaction.workspaceId !== owner.workspace.id) {
    return sendError(res, 404, "Payment not found.");
  }

  try {
    return res.json({ status: await processPayment(transaction.reference) });
  } catch (error) {
    return sendPaystackFailure(res, error);
  }
});

billingRouter.post("/cancel", async (req, res) => {
  const owner = await requireOwner(req, res);
  if (!owner) return;
  if (!requirePaystack(res)) return;

  const existing = await prisma.subscription.findUnique({ where: { workspaceId: owner.workspace.id } });
  if (!existing || (existing.status !== "active" && existing.status !== "past_due")) {
    return sendError(res, 409, "There is no renewing subscription to cancel.");
  }

  try {
    const subscription = await syncSubscription(existing);
    if (!subscription.subscriptionCode || !subscription.customerId) {
      return sendError(res, 409, "Your subscription is still being set up. Please try again in a minute.");
    }

    if (subscription.status === "active" || subscription.status === "past_due") {
      const remote = (await paystack.listCustomerSubscriptions(subscription.customerId)).find(
        (item) => item.subscription_code === subscription.subscriptionCode
      );
      if (!remote) throw new Error(`Subscription ${subscription.subscriptionCode} was not found on Paystack.`);
      await paystack.disableSubscription(remote.subscription_code, remote.email_token);
    }

    const updated = await prisma.subscription.update({
      where: { id: subscription.id },
      data: { status: "non_renewing" }
    });
    return res.json({ subscription: serializeSubscription(updated) });
  } catch (error) {
    return sendPaystackFailure(res, error);
  }
});

billingRouter.post("/manage-link", async (req, res) => {
  const owner = await requireOwner(req, res);
  if (!owner) return;
  if (!requirePaystack(res)) return;

  const subscription = await prisma.subscription.findUnique({ where: { workspaceId: owner.workspace.id } });
  if (!subscription?.subscriptionCode) {
    return sendError(res, 409, "There is no subscription to manage yet.");
  }

  try {
    const { link } = await paystack.getManageLink(subscription.subscriptionCode);
    return res.json({ url: link });
  } catch (error) {
    return sendPaystackFailure(res, error);
  }
});

type WebhookEvent = {
  event?: string;
  data?: { reference?: string; customer?: { customer_code?: string } };
};

/**
 * Events are only a prompt to re-read Paystack, never a source of truth.
 * A 5xx answer makes Paystack deliver the event again later.
 */
export async function billingWebhookHandler(req: Request, res: Response) {
  const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  if (!isValidWebhookSignature(rawBody, req.get("x-paystack-signature"))) {
    return sendError(res, 401, "Invalid signature.");
  }

  // Without plan codes a real payment would be dismissed as unrelated, so ask for a retry.
  const problem = getPaystackConfigError();
  if (problem) {
    console.error(`Paystack webhook deferred: ${problem}`);
    return sendError(res, 503, "Billing is not configured.");
  }

  let event: WebhookEvent;
  try {
    event = JSON.parse(rawBody.toString("utf8")) as WebhookEvent;
  } catch {
    return sendError(res, 400, "Invalid payload.");
  }

  try {
    if (event.event === "charge.success" && event.data?.reference) {
      await processPayment(event.data.reference);
    } else if (event.event?.startsWith("subscription.") || event.event?.startsWith("invoice.")) {
      const customerCode = event.data?.customer?.customer_code;
      const subscription = customerCode
        ? await prisma.subscription.findUnique({ where: { customerCode } })
        : null;
      if (subscription) await syncSubscription(subscription);
    }
    return res.sendStatus(200);
  } catch (error) {
    console.error(`Paystack webhook ${event.event} failed:`, error);
    return res.sendStatus(500);
  }
}
