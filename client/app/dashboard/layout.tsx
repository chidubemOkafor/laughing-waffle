import type { ReactNode } from "react";
import { DashboardAuthGate } from "@/components/auth/dashboard-auth-gate";
import { BrandLogo } from "@/components/brand-logo";
import { ApiUsageCard } from "@/components/dashboard/api-usage-card";
import { DashboardHeaderActions } from "@/components/dashboard/dashboard-header-actions";
import { DashboardNav } from "@/components/dashboard/dashboard-nav";
import { LogoutButton } from "@/components/dashboard/logout-button";
import { MobileNav } from "@/components/dashboard/mobile-nav";
import { PausedProjectBanner } from "@/components/dashboard/paused-project-banner";
import { ProjectProvider } from "@/components/dashboard/project-context";
import { ProjectSwitcher } from "@/components/dashboard/project-switcher";

export default function DashboardLayout({
  children
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <DashboardAuthGate>
      <ProjectProvider>
        <div className="min-h-screen bg-paper text-ink">
          <div className="grid min-h-screen grid-cols-[minmax(0,1fr)] lg:grid-cols-[248px_minmax(0,1fr)]">
            <aside className="sticky top-0 hidden h-screen overflow-y-auto border-r border-cloud bg-white lg:flex lg:flex-col">
              <div className="flex h-16 shrink-0 items-center border-b border-cloud px-5">
                <BrandLogo href="/dashboard" />
              </div>

              <DashboardNav />
              <div className="mt-auto">
                <ApiUsageCard />
                <div className="border-t border-cloud px-3 py-3">
                  <LogoutButton />
                </div>
              </div>
            </aside>

            <div className="min-w-0">
              <header className="sticky top-0 z-20 border-b border-cloud bg-white/95 backdrop-blur">
                <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
                  <div className="flex min-w-0 items-center gap-2">
                    <MobileNav />
                    <ProjectSwitcher />
                  </div>

                  <DashboardHeaderActions />
                </div>
              </header>

              <PausedProjectBanner />
              {children}
            </div>
          </div>
        </div>
      </ProjectProvider>
    </DashboardAuthGate>
  );
}
