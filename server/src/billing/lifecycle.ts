import type { Prisma, Subscription } from "@prisma/client";
import { prisma } from "../db.js";
import {
  formatEmailMoney,
  paymentDueEmail,
  periodEndingEmail,
  proEndedEmail
} from "../email/billing-emails.js";
import { sendEmail } from "../email/send-email.js";
import { planLimits } from "./plans.js";
import { getGraceEnd, isEntitled, isPaymentOverdue, resolvePlan } from "./subscriptions.js";

const DAY = 24 * 60 * 60 * 1000;
const REMIND_BEFORE = 7 * DAY;
const FINAL_REMINDER_BEFORE = 2 * DAY;

type Notice = "reminderSentAt" | "finalReminderSentAt" | "dueSentAt" | "endedSentAt";

/** Sends the billing emails and moves lapsed workspaces to what the Free plan covers. */
export async function runSubscriptionLifecycle(now = new Date()) {
  await resumeUpgradedProjects();

  const subscriptions = await prisma.subscription.findMany({
    where: {
      OR: [
        {
          reminderSentAt: null,
          status: { in: ["active", "non_renewing"] },
          currentPeriodEnd: { gt: now, lte: new Date(now.getTime() + REMIND_BEFORE) }
        },
        {
          finalReminderSentAt: null,
          status: { in: ["active", "non_renewing"] },
          currentPeriodEnd: { gt: now, lte: new Date(now.getTime() + FINAL_REMINDER_BEFORE) }
        },
        { dueSentAt: null, status: "past_due" },
        { dueSentAt: null, status: "active", currentPeriodEnd: { lte: now } },
        { endedSentAt: null, currentPeriodEnd: { lte: now } }
      ]
    },
    include: { workspace: true }
  });

  for (const subscription of subscriptions) {
    try {
      // A plan set by hand on the workspace outlives any subscription.
      if (resolvePlan(subscription.workspace.plan, null) !== "free") continue;

      if (!isEntitled(subscription, now)) {
        if (!subscription.endedSentAt) await endPro(subscription);
      } else if (isPaymentOverdue(subscription, now)) {
        const amount = await getLastAmount(subscription.workspaceId);
        await notify(subscription, "dueSentAt", (to) =>
          paymentDueEmail(to, { proUntil: getGraceEnd(subscription), amount })
        );
      } else if (subscription.currentPeriodEnd > now) {
        const renews = subscription.status === "active";
        // Inside the last two days only the final reminder applies, even if the first was never sent.
        const isFinal = subscription.currentPeriodEnd.getTime() - now.getTime() <= FINAL_REMINDER_BEFORE;
        const amount = await getLastAmount(subscription.workspaceId);
        const card = subscription.cardLast4 ? `${subscription.cardBrand ?? "Card"} ending ${subscription.cardLast4}` : null;
        await notify(subscription, isFinal ? "finalReminderSentAt" : "reminderSentAt", (to) =>
          periodEndingEmail(to, { endsAt: subscription.currentPeriodEnd, renews, isFinal, amount, card })
        );
      }
    } catch (error) {
      console.error(`Billing lifecycle failed for subscription ${subscription.id}:`, error);
    }
  }
}

async function endPro(subscription: Subscription) {
  const { active, paused } = await pauseExtraProjects(subscription.workspaceId);
  await notify(subscription, "endedSentAt", (to) =>
    proEndedEmail(to, { activeProject: active[0] ?? null, pausedProjects: paused })
  );
}

/** Keeps the projects that are used the most, so a live site is the last thing to be paused. */
async function pauseExtraProjects(workspaceId: string) {
  const projects = await prisma.project.findMany({
    where: { workspaceId, deletedAt: null },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, pausedAt: true, _count: { select: { posts: { where: { deletedAt: null } } } } }
  });
  const traffic = await prisma.apiRequestLog.groupBy({
    by: ["projectId"],
    where: { projectId: { in: projects.map((item) => item.id) }, createdAt: { gte: new Date(Date.now() - 30 * DAY) } },
    _count: true
  });
  const requests = new Map(traffic.map((item) => [item.projectId, item._count]));
  const ranked = [...projects].sort(
    (a, b) =>
      Number(a.pausedAt !== null) - Number(b.pausedAt !== null) ||
      (requests.get(b.id) ?? 0) - (requests.get(a.id) ?? 0) ||
      b._count.posts - a._count.posts
  );
  const extra = ranked.slice(planLimits.free.projects);
  await prisma.project.updateMany({
    where: { id: { in: extra.map((item) => item.id) }, pausedAt: null },
    data: { pausedAt: new Date() }
  });
  return {
    active: ranked.slice(0, planLimits.free.projects).map((item) => item.name),
    paused: extra.map((item) => item.name)
  };
}

/** Payments resume projects at once; this also covers Pro granted by hand. */
async function resumeUpgradedProjects() {
  const workspaces = await prisma.workspace.findMany({
    where: { projects: { some: { pausedAt: { not: null }, deletedAt: null } } },
    include: { subscription: true }
  });
  for (const workspace of workspaces) {
    if (resolvePlan(workspace.plan, workspace.subscription) !== "free") {
      await prisma.project.updateMany({ where: { workspaceId: workspace.id }, data: { pausedAt: null } });
    }
  }
}

async function getLastAmount(workspaceId: string) {
  const payment = await prisma.billingTransaction.findFirst({
    where: { workspaceId, status: "success" },
    orderBy: { paidAt: "desc" }
  });
  return payment ? formatEmailMoney(payment.amount, payment.currency) : null;
}

/** Claims the notice before sending, so two servers cannot send it twice; a failed send is retried next run. */
async function notify(
  subscription: Subscription,
  notice: Notice,
  build: (to: { name: string }) => { subject: string; html: string; text: string }
) {
  const claim: Prisma.SubscriptionUpdateManyArgs = {
    where: { id: subscription.id, [notice]: null },
    // updatedAt decides when Paystack is checked next, so an email must not move it.
    data: { [notice]: new Date(), updatedAt: subscription.updatedAt }
  };
  if ((await prisma.subscription.updateMany(claim)).count === 0) return;

  try {
    const owners = await prisma.workspaceMember.findMany({
      where: { workspaceId: subscription.workspaceId, role: "owner" },
      include: { user: true }
    });
    for (const { user } of owners) await sendEmail({ to: user.email, ...build(user) });
  } catch (error) {
    await prisma.subscription.update({
      where: { id: subscription.id },
      data: { [notice]: null, updatedAt: subscription.updatedAt }
    });
    throw error;
  }
}
