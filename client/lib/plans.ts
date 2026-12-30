export type BillingInterval = "monthly" | "annual";

export type Plan = {
  name: string;
  audience: string;
  description: string;
  features: string[];
};

/** Keep in step with `planLimits` in server/src/billing/plans.ts. */
export const freePlan: Plan = {
  name: "Free",
  audience: "For trying it out",
  description: "Everything you need to publish a first blog and connect it to your app.",
  features: ["1 project", "25 posts", "1,000 API requests per month", "250 MB image storage"]
};

export const proPlan: Plan = {
  name: "Pro",
  audience: "For teams and higher traffic",
  description: "Room for more projects, more posts and real production traffic.",
  features: ["25 projects", "10,000 posts", "500,000 API requests per month", "100 GB image storage"]
};

/** Keep in step with `proPricing` in server/src/billing/plans.ts. */
export const proPrices: Record<BillingInterval, { price: string; period: string; note: string }> = {
  monthly: { price: "$30", period: "per month", note: "Billed monthly. Cancel anytime." },
  annual: { price: "$300", period: "per year", note: "Works out at $25 per month, two months free." }
};
