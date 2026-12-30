"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import posthog from "posthog-js";
import type { Route } from "next";
import { API_URL } from "@/lib/api";
import { withNext } from "@/lib/next-path";

export function DashboardAuthGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let cancelled = false;

    // Come back to the same page after signing in (e.g. returning from checkout).
    const loginPath = withNext("/login", window.location.pathname + window.location.search) as Route;

    async function checkSession() {
      try {
        const response = await fetch(`${API_URL}/api/auth/me`, {
          credentials: "include"
        });

        if (!response.ok) {
          router.replace(loginPath);
          return;
        }

        const data = await response.json();
        const user = data?.user;

        if (!cancelled) {
          if (user?.id) {
            posthog.identify(user.id, { email: user.email, name: user.name });
          }
          setAuthorized(true);
        }
      } catch {
        router.replace(loginPath);
      } finally {
        if (!cancelled) {
          setChecking(false);
        }
      }
    }

    checkSession();

    return () => {
      cancelled = true;
    };
  }, [router]);

  if (checking || !authorized) {
    return null;
  }

  return <>{children}</>;
}
