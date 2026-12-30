/**
 * End-to-end billing test against a fake Paystack and a real, LOCAL Postgres.
 *   DATABASE_URL=postgresql://...@127.0.0.1/db npm run test:billing
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import { createServer } from "node:http";
import type { PaystackSubscription, PaystackTransaction } from "../billing/paystack.js";

const databaseUrl = process.env.DATABASE_URL ?? "";
if (!/@(127\.0\.0\.1|localhost)[:/]/.test(databaseUrl)) {
  console.error("Refusing to run: set DATABASE_URL in the environment to a local, disposable Postgres database.");
  process.exit(1);
}

const secret = "sk_test_smoke";
const apiPort = 4310;
const paystackPort = 4311;
const api = `http://127.0.0.1:${apiPort}/api/billing`;
// Set before config loads, so nothing here can reach the real Paystack.
Object.assign(process.env, {
  PAYSTACK_MODE: "test",
  NGN_PER_USD: "1400",
  PAYSTACK_SECRET_KEY: secret,
  PAYSTACK_PLAN_MONTHLY: "PLN_m",
  PAYSTACK_PLAN_ANNUAL: "PLN_a",
  PAYSTACK_BASE_URL: `http://127.0.0.1:${paystackPort}`
});
const { prisma } = await import("../db.js");
const { reconcileBilling } = await import("../billing/reconcile.js");
const { createSession } = await import("../auth/session.js");
const { config } = await import("../config.js");

/* ─── Fake Paystack ─── */
const plans: Record<string, { plan_code: string; amount: number; interval: string; currency: string }> = {
  PLN_m: { plan_code: "PLN_m", amount: 4_200_000, interval: "monthly", currency: "NGN" },
  PLN_a: { plan_code: "PLN_a", amount: 42_000_000, interval: "annually", currency: "NGN" }
};
const payments = new Map<string, PaystackTransaction>();
let remoteSubscriptions: PaystackSubscription[] = [];
let lastInitialize: Record<string, unknown> = {};
const customer = { id: 77, customer_code: `CUS_${Date.now()}` };
const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

function addRemoteSubscription(code: string, planCode: string, createdAt: string, nextPayment: string) {
  remoteSubscriptions.push({
    status: "active",
    subscription_code: code,
    email_token: `token_${code}`,
    next_payment_date: nextPayment,
    createdAt,
    plan: { plan_code: planCode },
    customer,
    authorization: { brand: "visa", last4: "4081" }
  });
}

const fake = createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {};
  const { pathname, searchParams } = new URL(req.url ?? "/", "http://x");
  const reply = (data: unknown, status = 200) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: status === 200, message: "fake", data }));
  };

  if (req.headers.authorization !== `Bearer ${secret}`) return reply(null, 401);
  if (pathname.startsWith("/plan/")) return reply(plans[pathname.slice(6)]);
  if (pathname === "/transaction/initialize") {
    lastInitialize = body;
    return reply({ authorization_url: `https://checkout.test/${body.reference}`, reference: body.reference });
  }
  if (pathname.startsWith("/transaction/verify/")) {
    const payment = payments.get(decodeURIComponent(pathname.slice(20)));
    return payment ? reply(payment) : reply(null, 404);
  }
  if (pathname === "/transaction") {
    return reply([...payments.values()].filter((item) => String(item.customer.id) === searchParams.get("customer")));
  }
  if (pathname === "/subscription/disable") {
    const match = remoteSubscriptions.find((s) => s.subscription_code === body.code && s.email_token === body.token);
    if (!match) return reply(null, 404);
    match.status = "non-renewing";
    match.next_payment_date = null;
    return reply(null);
  }
  if (pathname === "/subscription") return reply(remoteSubscriptions);
  return reply(null, 404);
}).listen(paystackPort, "127.0.0.1");

const server = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], {
  stdio: ["ignore", "ignore", "pipe"],
  env: {
    ...process.env,
    PORT: String(apiPort)
  }
});
let serverLog = "";
server.stderr.on("data", (chunk) => (serverLog += chunk));

/* ─── Helpers ─── */
async function createOwner(role = "owner") {
  const user = await prisma.user.create({
    data: {
      name: "Smoke",
      email: `billing-smoke-${crypto.randomUUID()}@example.test`,
      passwordHash: "x",
      emailVerifiedAt: new Date(),
      memberships: { create: { role, workspace: { create: { name: "Smoke" } } } }
    },
    include: { memberships: true }
  });
  const { token } = await createSession(user.id);
  return { user, workspaceId: user.memberships[0].workspaceId, cookie: `${config.sessionCookieName}=${token}` };
}

async function call(cookie: string, path: string, body?: unknown) {
  const response = await fetch(api + path, {
    method: body ? "POST" : "GET",
    headers: { cookie, "Content-Type": "application/json", origin: "http://localhost:3000" },
    body: body ? JSON.stringify(body) : undefined
  });
  return { status: response.status, body: (await response.json()) as any };
}

async function webhook(event: unknown, signWith = secret) {
  const raw = JSON.stringify(event);
  const signature = crypto.createHmac("sha512", signWith).update(raw).digest("hex");
  const response = await fetch(`${api}/webhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-paystack-signature": signature },
    body: raw
  });
  return response.status;
}

function pay(reference: string, planCode: string, overrides: Partial<PaystackTransaction> = {}) {
  payments.set(reference, {
    status: "success",
    reference,
    amount: plans[planCode].amount,
    currency: "NGN",
    paid_at: new Date().toISOString(),
    plan: planCode,
    customer,
    authorization: { brand: "visa ", last4: "4081" },
    ...overrides
  });
}

let failures = 0;
async function test(name: string, run: () => Promise<void>) {
  try {
    await run();
    console.log(`PASS ${name}`);
  } catch (error) {
    failures += 1;
    console.error(`FAIL ${name}\n`, error);
  }
}

const users: string[] = [];
try {
  for (let attempt = 0; ; attempt += 1) {
    if (await fetch(`http://127.0.0.1:${apiPort}/health`).then((r) => r.ok, () => false)) break;
    if (attempt > 100) throw new Error(`Server did not start.\n${serverLog}`);
    await new Promise((resolve) => setTimeout(resolve, 200));
  }

  const owner = await createOwner();
  const stranger = await createOwner();
  const editor = await createOwner("editor");
  const absent = await createOwner();
  users.push(owner.user.id, stranger.user.id, editor.user.id, absent.user.id);
  let reference = "";

  await test("requires a session and the owner role", async () => {
    assert.equal((await call("", "/")).status, 401);
    assert.equal((await call(editor.cookie, "/checkout", { interval: "monthly" })).status, 403);
  });

  await test("rejects unknown intervals and mispriced plans", async () => {
    assert.equal((await call(owner.cookie, "/checkout", { interval: "weekly" })).status, 400);
    plans.PLN_m.amount = 3000;
    assert.equal((await call(owner.cookie, "/checkout", { interval: "monthly" })).status, 502);
    plans.PLN_m.amount = 4_200_000;
  });

  await test("annual checkout charges the naira equivalent of $300 on the annual plan", async () => {
    const result = await call(owner.cookie, "/checkout", { interval: "annual" });
    assert.equal(result.status, 201);
    assert.equal(lastInitialize.amount, 42_000_000);
    assert.equal(lastInitialize.plan, "PLN_a");
    assert.equal(lastInitialize.callback_url, "http://localhost:3000/dashboard/billing");
  });

  await test("monthly checkout charges the naira equivalent of $30 and grants nothing before payment", async () => {
    const result = await call(owner.cookie, "/checkout", { interval: "monthly" });
    reference = result.body.reference;
    assert.equal(lastInitialize.amount, 4_200_000);
    assert.equal(lastInitialize.plan, "PLN_m");
    assert.equal((await call(owner.cookie, "/")).body.plan, "free");
  });

  await test("abandoned, underpaid and wrong-currency payments grant nothing", async () => {
    pay(reference, "PLN_m", { status: "abandoned" });
    assert.equal((await call(owner.cookie, "/verify", { reference })).body.status, "pending");
    pay(reference, "PLN_m", { amount: 100 });
    assert.equal((await call(owner.cookie, "/verify", { reference })).body.status, "failed");
    pay(reference, "PLN_m", { currency: "USD" });
    assert.equal((await call(owner.cookie, "/verify", { reference })).body.status, "failed");
    assert.equal((await call(owner.cookie, "/")).body.plan, "free");
  });

  await test("another account cannot claim the payment", async () => {
    pay(reference, "PLN_m");
    assert.equal((await call(stranger.cookie, "/verify", { reference })).status, 404);
  });

  await test("webhook with a bad signature is rejected", async () => {
    assert.equal(await webhook({ event: "charge.success", data: { reference } }, "wrong"), 401);
    assert.equal((await call(owner.cookie, "/")).body.plan, "free");
  });

  await test("racing webhooks and browser return apply the payment once", async () => {
    addRemoteSubscription(`SUB_1_${customer.customer_code}`, "PLN_m", inDays(0), inDays(31));
    const event = { event: "charge.success", data: { reference } };
    const [a, b, c] = await Promise.all([webhook(event), webhook(event), call(owner.cookie, "/verify", { reference })]);
    assert.deepEqual([a, b, c.body.status], [200, 200, "success"]);
    const state = (await call(owner.cookie, "/")).body;
    assert.equal(state.plan, "pro");
    assert.equal(state.subscription.status, "active");
    assert.equal(state.subscription.cardLast4, "4081");
    assert.equal(state.payments.length, 1);
    assert.equal((await call(stranger.cookie, "/")).body.plan, "free");
  });

  await test("the renewal date shown is the day Paystack will charge", async () => {
    const usual = remoteSubscriptions[0].next_payment_date;
    remoteSubscriptions[0].next_payment_date = inDays(26);
    await webhook({ event: "invoice.update", data: { customer } });
    const { subscription } = (await call(owner.cookie, "/")).body;
    assert.equal(subscription.currentPeriodEnd, remoteSubscriptions[0].next_payment_date);
    remoteSubscriptions[0].next_payment_date = usual;
  });

  await test("a second checkout is refused while subscribed", async () => {
    assert.equal((await call(owner.cookie, "/checkout", { interval: "annual" })).status, 409);
  });

  await test("renewal charge extends the period and is recorded once", async () => {
    pay("renewal-1", "PLN_m");
    remoteSubscriptions[0].next_payment_date = inDays(62);
    const event = { event: "charge.success", data: { reference: "renewal-1" } };
    assert.equal(await webhook(event), 200);
    assert.equal(await webhook(event), 200);
    const state = (await call(owner.cookie, "/")).body;
    assert.equal(state.payments.length, 2);
    assert.ok(Date.parse(state.subscription.currentPeriodEnd) > Date.now() + 60 * 86_400_000);
  });

  await test("a subscriber on an older exchange-rate plan still renews", async () => {
    const usePlan = async (from: string, to: string) => {
      const where = { workspaceId: owner.workspaceId, planCode: from };
      await prisma.billingTransaction.updateMany({ where: { ...where, kind: "checkout" }, data: { planCode: to } });
      await prisma.subscription.updateMany({ where, data: { planCode: to } });
      remoteSubscriptions[0].plan.plan_code = to;
    };
    await usePlan("PLN_m", "PLN_old");
    pay("renewal-old", "PLN_m", { plan: "PLN_old", amount: 3_900_000 });
    assert.equal(await webhook({ event: "charge.success", data: { reference: "renewal-old" } }), 200);
    const state = (await call(owner.cookie, "/")).body;
    assert.deepEqual([state.payments.length, state.payments[0].amount], [3, 3_900_000]);
    assert.deepEqual([state.subscription.status, state.subscription.interval], ["active", "monthly"]);
    await usePlan("PLN_old", "PLN_m");
  });

  await test("without webhooks, a checkout paid after closing the browser is applied", async () => {
    const started = (await call(absent.cookie, "/checkout", { interval: "monthly" })).body.reference;
    pay(started, "PLN_m", { customer: { id: 78, customer_code: `${customer.customer_code}_absent` } });
    assert.equal((await call(absent.cookie, "/")).body.plan, "free");
    await prisma.billingTransaction.update({
      where: { reference: started },
      data: { createdAt: new Date(Date.now() - 5 * 60_000) }
    });
    await reconcileBilling();
    assert.equal((await call(absent.cookie, "/")).body.plan, "pro");
  });

  await test("without webhooks, renewals and outside cancellations are picked up", async () => {
    const where = { workspaceId: owner.workspaceId };
    const makeDue = () =>
      prisma.subscription.update({ where, data: { updatedAt: new Date(Date.now() - 7 * 3_600_000) } });
    const before = (await call(owner.cookie, "/")).body.payments.length;
    pay("renewal-polled", "PLN_m");
    pay("other-product", "PLN_m", { plan: "PLN_other", amount: 1_500_000 });
    remoteSubscriptions[0].next_payment_date = inDays(93);
    await makeDue();
    await reconcileBilling();
    await makeDue();
    await reconcileBilling();
    let state = (await call(owner.cookie, "/")).body;
    assert.equal(state.payments.length, before + 1);
    assert.ok(Date.parse(state.subscription.currentPeriodEnd) > Date.now() + 92 * 86_400_000);

    remoteSubscriptions[0].status = "non-renewing";
    await makeDue();
    await reconcileBilling();
    state = (await call(owner.cookie, "/")).body;
    assert.deepEqual([state.subscription.status, state.plan], ["non_renewing", "pro"]);
    remoteSubscriptions[0].status = "active";
    await webhook({ event: "subscription.create", data: { customer } });
  });

  await test("failed renewal is past due, then loses Pro after the grace period", async () => {
    remoteSubscriptions[0].status = "attention";
    assert.equal(await webhook({ event: "invoice.payment_failed", data: { customer } }), 200);
    let state = (await call(owner.cookie, "/")).body;
    assert.deepEqual([state.subscription.status, state.plan], ["past_due", "pro"]);
    const original = state.subscription.currentPeriodEnd;
    const setEnd = (value: string) =>
      prisma.subscription.update({ where: { workspaceId: owner.workspaceId }, data: { currentPeriodEnd: value } });
    await setEnd(inDays(-1));
    assert.equal((await call(owner.cookie, "/")).body.plan, "pro");
    await setEnd(inDays(-4));
    assert.equal((await call(owner.cookie, "/")).body.plan, "free");
    await setEnd(original);
    remoteSubscriptions[0].status = "active";
    await webhook({ event: "invoice.update", data: { customer } });
    state = (await call(owner.cookie, "/")).body;
    assert.equal(state.subscription.status, "active");
  });

  await test("paying through a second open checkout leaves one renewing subscription", async () => {
    const pending = await prisma.billingTransaction.findFirstOrThrow({
      where: { workspaceId: owner.workspaceId, interval: "annual", status: "pending" }
    });
    pay(pending.reference, "PLN_a");
    addRemoteSubscription(`SUB_2_${customer.customer_code}`, "PLN_a", inDays(1), inDays(365));
    assert.equal(await webhook({ event: "charge.success", data: { reference: pending.reference } }), 200);
    assert.deepEqual(remoteSubscriptions.map((s) => s.status), ["non-renewing", "active"]);
    assert.equal((await call(owner.cookie, "/")).body.subscription.interval, "annual");
  });

  await test("cancel stops renewal but keeps Pro until the period ends", async () => {
    assert.equal((await call(owner.cookie, "/cancel", {})).status, 200);
    assert.equal(remoteSubscriptions[1].status, "non-renewing");
    assert.equal(await webhook({ event: "subscription.not_renew", data: { customer } }), 200);
    let state = (await call(owner.cookie, "/")).body;
    assert.deepEqual([state.subscription.status, state.plan], ["non_renewing", "pro"]);
    // Replaying the old payment must not reactivate anything.
    await call(owner.cookie, "/verify", { reference });
    state = (await call(owner.cookie, "/")).body;
    assert.equal(state.subscription.status, "non_renewing");
    await prisma.subscription.update({
      where: { workspaceId: owner.workspaceId },
      data: { currentPeriodEnd: inDays(-1) }
    });
    assert.equal((await call(owner.cookie, "/")).body.plan, "free");
  });
} catch (error) {
  failures += 1;
  console.error(error);
} finally {
  const members = await prisma.workspaceMember.findMany({ where: { userId: { in: users } } });
  await prisma.workspace.deleteMany({ where: { id: { in: members.map((m) => m.workspaceId) } } });
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  await prisma.$disconnect();
  server.kill();
  fake.close();
  fake.closeAllConnections();
}

if (failures > 0) console.error(`\n${failures} failed.\n${serverLog}`);
process.exit(failures > 0 ? 1 : 0);
