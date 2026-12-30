"use client";

import { useRef } from "react";
import { Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { DashboardNav } from "@/components/dashboard/dashboard-nav";
import { LogoutButton } from "@/components/dashboard/logout-button";

/** Dashboard menu below the `lg` breakpoint. A native dialog handles focus and Escape. */
export function MobileNav() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const close = () => dialogRef.current?.close();

  return (
    <div className="lg:hidden">
      <button
        type="button"
        className="btn btn-secondary w-10 px-0"
        aria-label="Open menu"
        aria-haspopup="dialog"
        onClick={() => dialogRef.current?.showModal()}
      >
        <Menu size={18} aria-hidden="true" />
      </button>

      <dialog
        ref={dialogRef}
        aria-label="Menu"
        className="m-0 h-dvh max-h-none w-72 max-w-[85vw] border-r border-cloud bg-white p-0 text-ink shadow-lift backdrop:bg-slate/25"
        onClick={(event) => event.target === event.currentTarget && close()}
      >
        <div className="flex min-h-full flex-col">
          <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-cloud px-4">
            <BrandLogo href="/dashboard" />
            <button type="button" className="btn w-10 px-0 text-slate hover:text-ink" aria-label="Close menu" onClick={close}>
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <DashboardNav onNavigate={close} />
          <div className="border-t border-cloud p-3">
            <LogoutButton />
          </div>
        </div>
      </dialog>
    </div>
  );
}
