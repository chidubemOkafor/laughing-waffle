"use client";

import Link from "next/link";
import { useState } from "react";
import { useProjects } from "@/components/dashboard/project-context";
import { API_URL } from "@/lib/api";

/** Shown on every dashboard page while the selected project is paused by the plan. */
export function PausedProjectBanner() {
  const { activeProject, isOwner, refreshProjects } = useProjects();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!activeProject.pausedAt) return null;

  async function activate() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`${API_URL}/api/projects/${activeProject.id}/activate`, {
        method: "POST",
        credentials: "include"
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setError(data?.error?.message ?? "Unable to switch projects.");
        return;
      }
      await refreshProjects();
    } catch {
      setError("Unable to reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="border-b border-cloud bg-white px-4 py-4 sm:px-6 lg:px-8">
      <p className="text-sm font-semibold text-ink">{activeProject.name} is paused</p>
      <p className="mt-1 text-sm leading-6 text-slate">
        The Free plan covers one active project. You can still read everything here, but you cannot edit it, and its API
        is off.
      </p>
      {isOwner ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href="/dashboard/billing" className="btn btn-primary">
            Upgrade to Pro
          </Link>
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={activate}>
            {busy ? "Switching…" : "Use this project instead"}
          </button>
        </div>
      ) : null}
      {error ? <p className="alert alert-error mt-3">{error}</p> : null}
    </div>
  );
}
