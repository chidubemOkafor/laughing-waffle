import { paystack } from "../billing/paystack.js";
import { chargeCurrency, getChargeAmount, proPricing, type BillingInterval } from "../billing/plans.js";
import { config } from "../config.js";

// Creates the two Pro plans (or finds them if they exist) and prints the env values.
if (!config.paystackSecretKey.startsWith(`sk_${config.paystackMode}_`)) {
  console.error(`Set PAYSTACK_SECRET_KEY to a ${config.paystackMode} key (PAYSTACK_MODE is "${config.paystackMode}").`);
  process.exit(1);
}

if (!(config.ngnPerUsd > 0) || !Number.isFinite(config.ngnPerUsd)) {
  console.error("Set NGN_PER_USD to the naira price of one US dollar.");
  process.exit(1);
}

const names: Record<BillingInterval, string> = {
  monthly: "LaughingWaffle Pro (monthly)",
  annual: "LaughingWaffle Pro (annual)"
};

const existing = await paystack.listPlans();

for (const interval of ["monthly", "annual"] as const) {
  const { paystackInterval } = proPricing[interval];
  const amount = getChargeAmount(interval);
  const match = existing.find(
    (plan) =>
      plan.name === names[interval] &&
      plan.amount === amount &&
      plan.currency === chargeCurrency &&
      plan.interval === paystackInterval
  );
  const plan =
    match ??
    (await paystack.createPlan({
      name: names[interval],
      amount,
      interval: paystackInterval,
      currency: chargeCurrency
    }));
  console.log(`PAYSTACK_PLAN_${interval.toUpperCase()}="${plan.plan_code}" # NGN ${(amount / 100).toLocaleString("en")}`);
}
