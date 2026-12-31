/**
 * End-to-end billing test against a fake Paystack and a real, LOCAL Postgres.
 *   DATABASE_URL=postgresql://...@127.0.0.1/db npm run test:billing
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import { createServer } from "node:http";
import type { PaystackRefund, PaystackSubscription, PaystackTransaction } from "../billing/paystack.js";

const databaseUrl = process.env.DATABASE_URL ?? "";
if (!/@(127\.0\.0\.1|localhost)[:/]/.test(databaseUrl)) {
  console.error("Refusing to run: set DATABASE_URL in the environment to a local, disposable Postgres database.");
  process.exit(1);
}

const secret = "sk_test_smoke";
const apiPort = 4310;
const paystackPort = 4311;
const api = `http://127.0.0.1:${apiPort}/api/billing`;
// Set before config loads, so nothing here can reach the real Paystack or send real email.
Object.assign(process.env, {
  RESEND_API_KEY: "",
  PAYSTACK_MODE: "test",
  NGN_PER_USD: "1400",
  PAYSTACK_SECRET_KEY: secret,
  PAYSTACK_PLAN_MONTHLY: "PLN_m",
  PAYSTACK_PLAN_ANNUAL: "PLN_a",
  PAYSTACK_BASE_URL: `http://127.0.0.1:${paystackPort}`
});
const { prisma } = await import("../db.js");
const { reconcileBilling } = await import("../billing/reconcile.js");
const { runSubscriptionLifecycle } = await import("../billing/lifecycle.js");
const { createSession } = await import("../auth/session.js");
const { config } = await import("../config.js");
const { hashToken } = await import("../utils/crypto.js");

/* ─── Fake Paystack ─── */
const plans: Record<string, { plan_code: string; amount: number; interval: string; currency: string }> = {
  PLN_m: { plan_code: "PLN_m", amount: 4_200_000, interval: "monthly", currency: "NGN" },
  PLN_a: { plan_code: "PLN_a", amount: 42_000_000, interval: "annually", currency: "NGN" }
};
const payments = new Map<string, PaystackTransaction>();
let refunds: PaystackRefund[] = [];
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
  if (pathname === "/refund") return reply(searchParams.get("page") === "1" ? refunds : []);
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

  await test("only a full, processed refund ends Pro and stops the renewal", async () => {
    const paid = await prisma.billingTransaction.findFirstOrThrow({
      where: { workspaceId: absent.workspaceId, status: "success" }
    });
    addRemoteSubscription("SUB_absent", "PLN_m", inDays(0), inDays(30));
    const remote = remoteSubscriptions[remoteSubscriptions.length - 1];
    remote.customer = { id: 78, customer_code: `${customer.customer_code}_absent` };
    const refund = (amount: number, status = "processed") => ({
      status,
      amount,
      transaction_reference: paid.reference,
      transaction_amount: paid.amount
    });
    const planAfter = async (items: PaystackRefund[]) => {
      refunds = items;
      await reconcileBilling();
      return (await call(absent.cookie, "/")).body.plan;
    };
    assert.equal(await planAfter([refund(500_000)]), "pro");
    assert.equal(await planAfter([refund(paid.amount, "pending")]), "pro");
    assert.equal(remote.status, "active");
    assert.equal(await planAfter([refund(500_000), refund(paid.amount - 500_000)]), "free");
    assert.equal(remote.status, "non-renewing");
    // Checking the refunded payment again must not bring Pro back.
    await call(absent.cookie, "/verify", { reference: paid.reference });
    assert.equal((await call(absent.cookie, "/")).body.plan, "free");
    assert.equal((await call(absent.cookie, "/checkout", { interval: "monthly" })).status, 201);
  });

  const root = `http://127.0.0.1:${apiPort}/api`;
  const send = async (path: string, init: { cookie?: string; key?: string; body?: unknown; method?: string } = {}) => {
    const isForm = init.body instanceof FormData;
    const response = await fetch(root + path, {
      method: init.method ?? (init.body ? "POST" : "GET"),
      headers: {
        ...(init.cookie ? { cookie: init.cookie } : {}),
        ...(init.key ? { authorization: `Bearer ${init.key}` } : {}),
        ...(isForm ? {} : { "Content-Type": "application/json" })
      },
      body: isForm ? (init.body as FormData) : init.body ? JSON.stringify(init.body) : undefined
    });
    return { status: response.status, cache: response.headers.get("cache-control"), body: (await response.json()) as any };
  };
  const createProject = async (slug: string) => {
    const user = await createOwner();
    users.push(user.user.id);
    const created = await send("/projects", { cookie: user.cookie, body: { name: slug, slug, description: "" } });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const projectId = created.body.project.id as string;
    const key = `smoke_${crypto.randomUUID()}`;
    const apiKey = await prisma.apiKey.create({
      data: {
        projectId,
        name: "Smoke",
        prefix: key.slice(0, 18),
        hashedSecret: hashToken(key),
        environment: "production",
        scopesJson: JSON.stringify(["content:read", "content:write"])
      }
    });
    return { ...user, slug, projectId, key, apiKeyId: apiKey.id };
  };
  const post = (slug: string) => ({ title: slug, slug, content: "Hello", status: "draft" });
  const setPlan = (workspaceId: string, plan: string) =>
    prisma.workspace.update({ where: { id: workspaceId }, data: { plan } });

  await test("Free stops at its project, post and image limits, and Pro lifts them", async () => {
    const free = await createProject(`limits-${Date.now()}`);
    const { cookie, key, projectId, slug, workspaceId } = free;
    await prisma.post.createMany({
      data: Array.from({ length: 24 }, (_, index) => ({ projectId, title: "Post", slug: `post-${index}` }))
    });
    assert.equal((await send(`/projects/${projectId}/posts`, { cookie, body: post("number-25") })).status, 201);

    const image = () => {
      const form = new FormData();
      form.set("file", new Blob(["x".repeat(2048)], { type: "image/png" }), "x.png");
      return form;
    };
    await prisma.media.create({
      data: { projectId, usage: "post-image", url: "x", path: "x", bytes: 250 * 1024 * 1024 - 1024 }
    });
    const blocked = [
      await send("/projects", { cookie, body: { name: "Second", slug: `${slug}-2`, description: "" } }),
      await send(`/projects/${projectId}/posts`, { cookie, body: post("number-26") }),
      await send(`/v1/projects/${slug}/posts`, { key, body: post("number-26") }),
      await send(`/projects/${projectId}/media`, { cookie, body: image() }),
      await send(`/v1/projects/${slug}/media`, { key, body: image() })
    ];
    assert.deepEqual(blocked.map((item) => item.status), [403, 403, 403, 403, 403]);
    assert.match(blocked[0].body.error.message, /includes 1 project\. Upgrade/);
    assert.match(blocked[1].body.error.message, /25 posts/);
    assert.match(blocked[3].body.error.message, /250 MB/);
    // What already exists stays available.
    assert.equal((await send(`/v1/projects/${slug}/posts`, { key })).status, 200);

    await setPlan(workspaceId, "pro");
    assert.equal((await send("/projects", { cookie, body: { name: "Second", slug: `${slug}-2`, description: "" } })).status, 201);
    assert.equal((await send(`/projects/${projectId}/posts`, { cookie, body: post("number-26") })).status, 201);
    const { usage } = (await send(`/projects/${projectId}/usage`, { cookie })).body;
    assert.deepEqual([usage.projects.used, usage.posts.used, usage.posts.limit], [2, 26, 10_000]);
  });

  await test("billing emails go out once each, a due payment holds new posts, and Pro ends on one project", async () => {
    const main = await createProject(`cycle-${Date.now()}`);
    const { cookie, key, projectId, slug, workspaceId, user } = main;
    const setSubscription = (status: string, days: number) =>
      prisma.subscription.update({ where: { workspaceId }, data: { status, currentPeriodEnd: inDays(days) } });
    const sentBy = async () => {
      const lines: string[] = [];
      const original = console.log;
      console.log = (...parts: unknown[]) => void lines.push(parts.join(" "));
      try {
        await runSubscriptionLifecycle();
        await runSubscriptionLifecycle();
      } finally {
        console.log = original;
      }
      const subjects: string[] = [];
      lines.forEach((line, index) => {
        if (line.includes(`To: ${user.email}`)) subjects.push(lines[index + 1].replace("[email:dev] Subject: ", ""));
      });
      return subjects;
    };

    const cycleCustomer = { id: 79, customer_code: `${customer.customer_code}_cycle` };
    const checkout = async () => {
      const started = await call(cookie, "/checkout", { interval: "monthly" });
      assert.equal(started.status, 201, JSON.stringify(started.body));
      pay(started.body.reference, "PLN_m", { customer: cycleCustomer });
      assert.equal((await call(cookie, "/verify", { reference: started.body.reference })).body.status, "success");
    };
    await checkout();
    const extra = await send("/projects", { cookie, body: { name: "Extra", slug: `${slug}-extra`, description: "" } });
    assert.equal(extra.status, 201);
    const extraId = extra.body.project.id as string;
    await prisma.apiRequestLog.create({
      data: { projectId, apiKeyId: main.apiKeyId, method: "GET", path: "/", status: 200 }
    });

    await setSubscription("active", 8);
    assert.deepEqual(await sentBy(), []);
    await setSubscription("active", 6);
    assert.match((await sentBy()).join("|"), /^Your Pro plan renews on [^|]+$/);

    await setSubscription("active", 1.9);
    assert.match((await sentBy()).join("|"), /^Reminder: your Pro plan renews on [^|]+$/);

    // A renewal Paystack has not reported yet must not hold a paying customer up.
    await setSubscription("active", -0.5);
    assert.deepEqual(await sentBy(), []);
    assert.equal((await send(`/projects/${projectId}/posts`, { cookie, body: post("on-time") })).status, 201);

    await setSubscription("past_due", -1);
    assert.deepEqual(await sentBy(), ["Your Pro payment is due"]);
    const held = await send(`/projects/${projectId}/posts`, { cookie, body: post("held") });
    assert.equal(held.status, 403);
    assert.match(held.body.error.message, /payment is due/);
    assert.equal((await send(`/v1/projects/${slug}/posts`, { key, body: post("held") })).status, 403);
    assert.equal((await send(`/v1/projects/${slug}/posts`, { key })).status, 200);

    // Paying the overdue bill lifts the hold.
    await checkout();
    assert.equal((await send(`/projects/${projectId}/posts`, { cookie, body: post("held") })).status, 201);

    await setSubscription("past_due", -4);
    assert.deepEqual(await sentBy(), ["Your Pro plan has ended"]);
    const states = async () => {
      const list = (await send("/projects", { cookie })).body.projects as Array<{ id: string; pausedAt: string | null }>;
      return [projectId, extraId].map((id) => (list.find((item) => item.id === id)?.pausedAt ? "paused" : "active"));
    };
    assert.deepEqual(await states(), ["active", "paused"]);
    assert.equal((await send(`/projects/${extraId}/posts`, { cookie, body: post("nope") })).status, 403);

    assert.equal((await send(`/projects/${extraId}/activate`, { cookie, method: "POST" })).status, 200);
    assert.deepEqual(await states(), ["paused", "active"]);
    assert.equal((await send(`/v1/projects/${slug}/posts`, { key })).status, 403);

    await checkout();
    // Cancelled with under two days left: one reminder for the new period, not two.
    await setSubscription("non_renewing", 1);
    assert.match((await sentBy()).join("|"), /^Reminder: your Pro plan ends on [^|]+$/);
    assert.deepEqual(await states(), ["active", "active"]);
    assert.equal((await send(`/v1/projects/${slug}/posts`, { key })).status, 200);
  });

  await test("API requests stop at the monthly limit on Free but not on Pro", async () => {
    const fill = (item: { projectId: string; apiKeyId: string }) =>
      prisma.apiRequestLog.createMany({
        data: Array.from({ length: 1000 }, () => ({
          projectId: item.projectId,
          apiKeyId: item.apiKeyId,
          method: "GET",
          path: "/",
          status: 200
        }))
      });
    const free = await createProject(`api-free-${Date.now()}`);
    const pro = await createProject(`api-pro-${Date.now()}`);
    await Promise.all([fill(free), fill(pro), setPlan(pro.workspaceId, "pro")]);
    const refused = await send(`/v1/projects/${free.slug}/posts`, { key: free.key });
    assert.deepEqual([refused.status, refused.cache], [429, "no-store"]);
    assert.equal((await send(`/v1/projects/${pro.slug}/posts`, { key: pro.key })).status, 200);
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
