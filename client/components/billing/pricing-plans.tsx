"use client";

import Link from "next/link";
import type { Route } from "next";
import { useState } from "react";
import { BillingToggle } from "@/components/billing/billing-toggle";
import { PlanCard } from "@/components/billing/plan-card";
import { withNext } from "@/lib/next-path";
import { freePlan, proPlan, proPrices, type BillingInterval } from "@/lib/plans";

/** Public pricing: toggle plus Free and Pro cards. */
export function PricingPlans() {
  const [interval, setInterval] = useState<BillingInterval>("monthly");
  const pro = proPrices[interval];

  return (
    <div>
      <div className="flex justify-center">
        <BillingToggle value={interval} onChange={setInterval} />
      </div>
      <div className="mx-auto mt-8 grid max-w-4xl gap-6 md:grid-cols-2">
        <PlanCard plan={freePlan} price="$0" period="forever" note="No card required.">
          <Link href="/signup" className="btn btn-secondary btn-lg w-full">
            Start free
          </Link>
        </PlanCard>
        <PlanCard plan={proPlan} price={pro.price} period={pro.period} note={pro.note} featured>
          <Link
            href={withNext("/signup", `/dashboard/billing?interval=${interval}`) as Route}
            className="btn btn-primary btn-lg w-full"
          >
            Get Pro
          </Link>
        </PlanCard>
      </div>
    </div>
  );
}
