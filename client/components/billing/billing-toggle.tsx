"use client";

import { useId } from "react";
import type { BillingInterval } from "@/lib/plans";

const options: Array<{ value: BillingInterval; label: string; badge?: string }> = [
  { value: "monthly", label: "Monthly" },
  { value: "annual", label: "Annual", badge: "2 months free" }
];

type BillingToggleProps = {
  value: BillingInterval;
  onChange: (value: BillingInterval) => void;
};

export function BillingToggle({ value, onChange }: BillingToggleProps) {
  const name = useId();

  return (
    <fieldset className="inline-flex rounded-xl border border-cloud bg-paper p-1">
      <legend className="sr-only">Billing period</legend>
      {options.map((option) => (
        <label
          key={option.value}
          className={[
            "flex h-10 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm font-semibold transition sm:px-4",
            "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand",
            value === option.value ? "bg-white text-ink shadow-sm" : "text-slate hover:text-ink"
          ].join(" ")}
        >
          <input
            type="radio"
            className="sr-only"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          {option.label}
          {option.badge ? (
            <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand-dark">
              {option.badge}
            </span>
          ) : null}
        </label>
      ))}
    </fieldset>
  );
}
