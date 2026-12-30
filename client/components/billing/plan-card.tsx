import type { ReactNode } from "react";
import { Check } from "lucide-react";
import type { Plan } from "@/lib/plans";

type PlanCardProps = {
  plan: Plan;
  price: string;
  period: string;
  note: string;
  featured?: boolean;
  /** Call to action. */
  children: ReactNode;
};

export function PlanCard({ plan, price, period, note, featured = false, children }: PlanCardProps) {
  return (
    <article
      className={[
        "flex h-full min-w-0 flex-col rounded-2xl border bg-white p-6 sm:p-8",
        featured ? "border-brand shadow-lift" : "border-cloud shadow-soft"
      ].join(" ")}
    >
      <h3 className="text-lg font-semibold text-ink">{plan.name}</h3>
      <p className="mt-1 text-sm text-slate">{plan.audience}</p>
      <p className="mt-6 flex flex-wrap items-baseline gap-x-2">
        <span className="text-5xl font-semibold tracking-tight text-ink">{price}</span>
        <span className="text-sm text-slate">{period}</span>
      </p>
      <p className="mt-2 text-sm text-slate">{note}</p>
      <div className="mt-6">{children}</div>
      <p className="mt-6 border-t border-cloud pt-6 text-sm leading-6 text-slate">{plan.description}</p>
      <ul className="mt-4 space-y-3">
        {plan.features.map((feature) => (
          <li key={feature} className="flex items-start gap-3 text-sm text-ink">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
            {feature}
          </li>
        ))}
      </ul>
    </article>
  );
}
