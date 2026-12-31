import { prisma } from "../db.js";
import { getBillingPeriodStart, planLimits } from "./plans.js";
import { getEffectivePlan, isPaymentOverdue } from "./subscriptions.js";

/** Totals across every project in the workspace, since the plan belongs to the workspace. */
export async function getWorkspaceUsage(workspaceId: string) {
  const inWorkspace = { project: { workspaceId, deletedAt: null }, deletedAt: null };
  const [projects, posts, apiRequests, images] = await Promise.all([
    prisma.project.count({ where: { workspaceId, deletedAt: null } }),
    prisma.post.count({ where: inWorkspace }),
    countApiRequests(workspaceId),
    prisma.media.aggregate({ where: inWorkspace, _sum: { bytes: true } })
  ]);
  return { projects, posts, apiRequests, imageStorageBytes: images._sum.bytes ?? 0 };
}

/** Deleted projects still count, so deleting one does not reset the month. */
async function countApiRequests(workspaceId: string) {
  const projects = await prisma.project.findMany({ where: { workspaceId }, select: { id: true } });
  return prisma.apiRequestLog.count({
    where: { projectId: { in: projects.map((item) => item.id) }, createdAt: { gte: getBillingPeriodStart() } }
  });
}

export async function getWorkspacePlan(workspaceId: string) {
  return getEffectivePlan(await prisma.workspace.findUniqueOrThrow({ where: { id: workspaceId } }));
}

export const pausedProjectMessage =
  "This project is paused because your plan covers fewer projects. Upgrade to Pro or make it your active project.";

/**
 * Why the workspace cannot add this, or null when it can. Only new items are
 * refused: content made on a bigger plan stays readable and editable.
 */
export async function getLimitError(
  workspaceId: string,
  resource: "projects" | "posts" | "imageStorageBytes",
  adding = 1
) {
  if (resource === "posts") {
    const subscription = await prisma.subscription.findUnique({ where: { workspaceId } });
    if (subscription && isPaymentOverdue(subscription)) {
      return "Your Pro payment is due. Pay it on the Billing page to create new posts.";
    }
  }

  const [plan, usage] = await Promise.all([getWorkspacePlan(workspaceId), getWorkspaceUsage(workspaceId)]);
  const limit = planLimits[plan][resource];
  if (usage[resource] + adding <= limit) return null;

  const allowance =
    resource === "projects"
      ? `${limit} ${limit === 1 ? "project" : "projects"}`
      : resource === "posts"
        ? `${limit.toLocaleString("en")} posts`
        : `${limit / 1024 ** 2 < 1024 ? `${limit / 1024 ** 2} MB` : `${limit / 1024 ** 3} GB`} of images`;
  const remedy = plan === "pro" ? "Delete some to make room." : "Upgrade to Pro on the Billing page to add more.";
  return `Your plan includes ${allowance}. ${remedy}`;
}

const API_CHECK_TTL_MS = 60_000;
const apiChecks = new Map<string, { exceeded: boolean; expiresAt: number }>();

/** Remembered for a minute so public API requests do not each count the month's log. */
export async function isApiLimitExceeded(workspaceId: string) {
  const known = apiChecks.get(workspaceId);
  if (known && known.expiresAt > Date.now()) return known.exceeded;

  const [plan, used] = await Promise.all([getWorkspacePlan(workspaceId), countApiRequests(workspaceId)]);
  const exceeded = used >= planLimits[plan].apiRequests;
  apiChecks.set(workspaceId, { exceeded, expiresAt: Date.now() + API_CHECK_TTL_MS });
  return exceeded;
}
