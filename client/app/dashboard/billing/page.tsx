"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BillingToggle } from "@/components/billing/billing-toggle";
import { PlanCard } from "@/components/billing/plan-card";
import { useProjects } from "@/components/dashboard/project-context";
import { API_URL } from "@/lib/api";
import { formatBillingDate, formatMoney, planChangedEvent, type BillingState } from "@/lib/billing";
import { proPlan, proPrices, type BillingInterval } from "@/lib/plans";
import { buildUsageMeters, formatUsageValue, type UsageResponse } from "@/lib/usage";

type Notice = { tone: "success" | "error" | "info"; text: string };

async function billingRequest<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${API_URL}/api/billing${path}`, {
    method: body ? "POST" : "GET",
    credentials: "include",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error?.message ?? "Something went wrong. Please try again.");
  return data as T;
}

function errorText(error: unknown) {
  // fetch() rejects with a TypeError when the API cannot be reached.
  if (error instanceof TypeError || !(error instanceof Error)) return "Unable to reach the server. Please try again.";
  return error.message;
}

function UsageBar({ label, used, limit }: { label: string; used: number; limit: number }) {
  const percentage = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={percentage}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-2 overflow-hidden rounded-full bg-cloud"
    >
      <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${percentage}%` }} />
    </div>
  );
}

const noticeClasses = { success: "alert-success", error: "alert-error", info: "alert-info" };

const statusBadges = {
  active: { label: "Active", className: "bg-[#127b72]/10 text-[#127b72]" },
  past_due: { label: "Payment failed", className: "bg-[#b42318]/[0.07] text-[#b42318]" },
  non_renewing: { label: "Cancels soon", className: "bg-amber/20 text-[#7a5200]" },
  cancelled: { label: "Ended", className: "bg-cloud text-slate" }
};

export default function BillingPage() {
  const { activeProject } = useProjects();
  const [billing, setBilling] = useState<BillingState | null>(null);
  const [billingError, setBillingError] = useState("");
  const [usage, setUsage] = useState<UsageResponse | null>(null);
  const [loadingUsage, setLoadingUsage] = useState(true);
  const [interval, setInterval] = useState<BillingInterval>("monthly");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState<"checkout" | "cancel" | "card" | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const started = useRef(false);

  const loadBilling = useCallback(async () => {
    try {
      setBilling(await billingRequest<BillingState>("/"));
      setBillingError("");
    } catch (error) {
      setBillingError(errorText(error));
    }
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    async function start() {
      const params = new URLSearchParams(window.location.search);
      if (params.get("interval") === "annual") setInterval("annual");

      // Paystack sends the customer back here with ?reference=…
      const reference = params.get("reference");
      if (reference) {
        setNotice({ tone: "info", text: "Confirming your payment…" });
        try {
          const { status } = await billingRequest<{ status: string }>("/verify", { reference });
          if (status === "success") {
            setNotice({ tone: "success", text: "Payment confirmed. You are now on Pro." });
            window.dispatchEvent(new Event(planChangedEvent));
          } else if (status === "pending") {
            setNotice({
              tone: "info",
              text: "This payment has not completed. If you did pay, your plan will update automatically once it clears."
            });
          } else {
            setNotice({ tone: "error", text: "The payment did not go through. Your plan has not changed." });
          }
          window.history.replaceState(null, "", window.location.pathname);
        } catch (error) {
          // The reference stays in the URL so that reloading retries.
          setNotice({ tone: "error", text: `${errorText(error)} Reload this page to check the payment again.` });
        }
      }

      await loadBilling();
    }

    void start();
  }, [loadBilling]);

  const plan = billing?.plan;

  useEffect(() => {
    let cancelled = false;

    async function loadUsage() {
      setLoadingUsage(true);
      try {
        const response = await fetch(`${API_URL}/api/projects/${activeProject.id}/usage`, { credentials: "include" });
        if (!response.ok) return;
        const data = (await response.json()) as UsageResponse;
        if (!cancelled) setUsage(data);
      } catch {
        // The panel shows its own "unavailable" message.
      } finally {
        if (!cancelled) setLoadingUsage(false);
      }
    }

    void loadUsage();
    return () => {
      cancelled = true;
    };
    // Limits change with the plan, so reload once an upgrade is confirmed.
  }, [activeProject.id, plan]);

  async function startCheckout() {
    setBusy("checkout");
    setNotice(null);
    try {
      const { authorizationUrl } = await billingRequest<{ authorizationUrl: string }>("/checkout", { interval });
      window.location.assign(authorizationUrl);
    } catch (error) {
      setNotice({ tone: "error", text: errorText(error) });
      setBusy(null);
    }
  }

  async function cancelSubscription() {
    setBusy("cancel");
    setNotice(null);
    try {
      await billingRequest("/cancel", {});
      setConfirmingCancel(false);
      setNotice({ tone: "success", text: "Your subscription will not renew." });
      await loadBilling();
    } catch (error) {
      setNotice({ tone: "error", text: errorText(error) });
    } finally {
      setBusy(null);
    }
  }

  async function updateCard() {
    setBusy("card");
    setNotice(null);
    try {
      const { url } = await billingRequest<{ url: string }>("/manage-link", {});
      window.location.assign(url);
    } catch (error) {
      setNotice({ tone: "error", text: errorText(error) });
      setBusy(null);
    }
  }

  const subscription = billing?.subscription ?? null;
  const renews = subscription?.status === "active" || subscription?.status === "past_due";
  const canUpgrade = billing !== null && ((!subscription?.entitled && billing.plan !== "pro") || Boolean(subscription?.paymentDue));
  const planName = plan ? `${plan.charAt(0).toUpperCase()}${plan.slice(1)}` : "";
  const badge = subscription ? statusBadges[subscription.status] : null;
  const usageMeters = usage ? buildUsageMeters(usage) : [];
  const price = proPrices[interval];

  return (
    <main className="px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <section>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">Billing</h1>
          <p className="mt-2 text-sm leading-6 text-slate">Your plan, payments and usage.</p>
        </section>

        <div aria-live="polite">
          {notice ? <p className={`alert ${noticeClasses[notice.tone]}`}>{notice.text}</p> : null}
        </div>
        {billingError ? (
          <div className="alert alert-error flex flex-wrap items-center justify-between gap-3">
            <span>{billingError}</span>
            <button type="button" className="font-semibold underline" onClick={() => void loadBilling()}>
              Try again
            </button>
          </div>
        ) : null}

        <section
          className={`grid min-w-0 items-start gap-6 ${canUpgrade ? "xl:grid-cols-[minmax(0,1fr)_minmax(0,420px)]" : ""}`}
        >
          <div className="min-w-0 space-y-6">
            <div className="card p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-medium text-slate">Current plan</h2>
                  <p className="mt-1 text-2xl font-semibold text-ink">
                    {planName || (billingError ? "Unavailable" : "Loading…")}
                  </p>
                </div>
                {badge ? (
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${badge.className}`}>{badge.label}</span>
                ) : null}
              </div>

              {subscription ? (
                <dl className="mt-5 grid gap-4 border-t border-cloud pt-5 text-sm sm:grid-cols-3">
                  <div>
                    <dt className="text-slate">Billing</dt>
                    <dd className="mt-1 font-medium text-ink">
                      {subscription.complimentary
                        ? "Free of charge"
                        : `${proPrices[subscription.interval].price} ${proPrices[subscription.interval].period}`}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate">
                      {subscription.status === "active" ? "Renews on" : subscription.entitled ? "Pro until" : "Ended on"}
                    </dt>
                    <dd className="mt-1 font-medium text-ink">{formatBillingDate(subscription.currentPeriodEnd)}</dd>
                  </div>
                  {subscription.cardLast4 ? (
                    <div>
                      <dt className="text-slate">Card</dt>
                      <dd className="mt-1 font-medium text-ink">
                        <span className="capitalize">{subscription.cardBrand ?? "Card"}</span> ending {subscription.cardLast4}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              ) : null}

              {subscription?.paymentDue ? (
                <p className="alert alert-error mt-5">
                  Your renewal has not been paid, so you cannot create new posts. Pay now to keep Pro.
                </p>
              ) : null}

              {renews ? (
                <div className="mt-5 flex flex-wrap items-center gap-2">
                  {confirmingCancel ? (
                    <>
                      <p className="w-full text-sm text-slate">
                        Cancel renewal? You keep Pro until{" "}
                        {subscription ? formatBillingDate(subscription.currentPeriodEnd) : "the period ends"}.
                      </p>
                      <button type="button" className="btn btn-danger" disabled={busy !== null} onClick={cancelSubscription}>
                        {busy === "cancel" ? "Cancelling…" : "Cancel subscription"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={busy !== null}
                        onClick={() => setConfirmingCancel(false)}
                      >
                        Keep Pro
                      </button>
                    </>
                  ) : (
                    <>
                      <button type="button" className="btn btn-secondary" disabled={busy !== null} onClick={updateCard}>
                        {busy === "card" ? "Opening…" : "Update card"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-outline"
                        disabled={busy !== null}
                        onClick={() => setConfirmingCancel(true)}
                      >
                        Cancel subscription
                      </button>
                    </>
                  )}
                </div>
              ) : null}
            </div>

            <div className="card p-5 sm:p-6">
              <h2 className="text-base font-semibold text-ink">Usage this month</h2>
              <div className="mt-5 space-y-5">
                {loadingUsage && !usage ? <p className="text-sm text-slate">Loading usage…</p> : null}
                {!loadingUsage && usageMeters.length === 0 ? (
                  <p className="text-sm text-slate">Usage is unavailable right now.</p>
                ) : null}
                {usageMeters.map((meter) => (
                  <div key={meter.label} className="space-y-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <p className="text-sm font-medium text-ink">{meter.label}</p>
                      <p className="text-sm tabular-nums text-slate">
                        {formatUsageValue(meter.used, meter.unit)} / {formatUsageValue(meter.limit, meter.unit)}
                      </p>
                    </div>
                    <UsageBar label={meter.label} used={meter.used} limit={meter.limit} />
                    <p className="text-xs text-slate">{meter.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {canUpgrade ? (
            <div className="min-w-0 space-y-4 max-xl:order-first">
              <BillingToggle value={interval} onChange={setInterval} />
              <PlanCard plan={proPlan} price={price.price} period={price.period} note={price.note} featured>
                <button
                  type="button"
                  className="btn btn-primary btn-lg w-full"
                  disabled={busy !== null || !billing?.configured}
                  onClick={startCheckout}
                >
                  {busy === "checkout" ? "Opening secure checkout…" : "Upgrade to Pro"}
                </button>
                {billing?.charge ? (
                  <p className="mt-3 text-center text-sm text-ink">
                    You will pay {formatMoney(billing.charge[interval], billing.charge.currency)}{" "}
                    {interval === "annual" ? "per year" : "per month"} at checkout.
                  </p>
                ) : null}
                <p className="mt-1 text-center text-xs leading-5 text-slate">
                  {!billing?.configured
                    ? "Payments are not available yet."
                    : billing.testMode
                      ? "Test mode: no real money is charged."
                      : "Secure checkout by Paystack."}
                </p>
              </PlanCard>
            </div>
          ) : null}
        </section>

        {billing && billing.payments.length > 0 ? (
          <section className="card overflow-hidden">
            <h2 className="border-b border-cloud px-5 py-4 text-base font-semibold text-ink sm:px-6">Payments</h2>
            <table className="w-full text-left text-sm">
              <thead className="bg-paper text-xs text-slate">
                <tr>
                  <th className="px-5 py-3 font-medium sm:px-6">Date</th>
                  <th className="px-5 py-3 font-medium sm:px-6">Plan</th>
                  <th className="px-5 py-3 text-right font-medium sm:px-6">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cloud">
                {billing.payments.map((payment) => (
                  <tr key={payment.reference}>
                    <td className="px-5 py-3.5 text-ink sm:px-6">{formatBillingDate(payment.paidAt)}</td>
                    <td className="px-5 py-3.5 text-slate sm:px-6">
                      Pro {payment.interval === "annual" ? "annual" : "monthly"}
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums text-ink sm:px-6">
                      {formatMoney(payment.amount, payment.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ) : null}
      </div>
    </main>
  );
}
