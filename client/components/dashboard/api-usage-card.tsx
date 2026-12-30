"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useProjects } from "@/components/dashboard/project-context";
import { API_URL } from "@/lib/api";
import { planChangedEvent } from "@/lib/billing";
import type { UsageResponse } from "@/lib/usage";

const fallbackApiUsage = { used: 0, limit: 1000 };

function formatCompactNumber(value: number) {
  return new Intl.NumberFormat("en", {
    notation: value >= 1000 ? "compact" : "standard",
    maximumFractionDigits: 1
  }).format(value);
}

export function ApiUsageCard() {
  const { activeProject, projects } = useProjects();
  const [apiUsage, setApiUsage] = useState(fallbackApiUsage);
  const [plan, setPlan] = useState<UsageResponse["plan"]>("free");

  useEffect(() => {
    if (projects.length === 0) {
      setApiUsage(fallbackApiUsage);
      return;
    }

    let cancelled = false;

    async function loadUsage() {
      try {
        const response = await fetch(`${API_URL}/api/projects/${activeProject.id}/usage`, {
          credentials: "include"
        });

        if (!response.ok) {
          return;
        }

        const data = (await response.json()) as UsageResponse;

        if (!cancelled) {
          setApiUsage(data.usage.apiRequests);
          setPlan(data.plan);
        }
      } catch {
        if (!cancelled) {
          setApiUsage(fallbackApiUsage);
        }
      }
    }

    loadUsage();
    window.addEventListener(planChangedEvent, loadUsage);

    return () => {
      cancelled = true;
      window.removeEventListener(planChangedEvent, loadUsage);
    };
  }, [activeProject.id, projects.length]);

  const percentage = apiUsage.limit > 0 ? Math.min(100, Math.round((apiUsage.used / apiUsage.limit) * 100)) : 0;

  return (
    <Link
      href="/dashboard/billing"
      className="mx-3 mb-4 block rounded-2xl border border-cloud bg-paper p-4 transition hover:border-slate/30"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate">API usage</p>
          <p className="mt-1 text-lg font-semibold text-ink">
            {formatCompactNumber(apiUsage.used)}
            <span className="text-sm font-normal text-slate"> / {formatCompactNumber(apiUsage.limit)}</span>
          </p>
        </div>
        <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold capitalize text-brand-dark">
          {plan}
        </span>
      </div>

      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-cloud">
        <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${percentage}%` }} />
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 text-xs">
        <span className="text-slate">{percentage}% used this month</span>
        <span className="font-semibold text-brand">{plan === "pro" ? "Manage" : "Upgrade"}</span>
      </div>
    </Link>
  );
}
