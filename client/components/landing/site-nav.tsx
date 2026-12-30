"use client";

import Link from "next/link";
import type { Route } from "next";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";

const links = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#features", label: "Features" },
  { href: "/#developers", label: "Developers" },
  { href: "/pricing", label: "Pricing" }
];

export function SiteNav() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <header
      className="sticky top-0 z-50 border-b border-cloud bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8"
      onKeyDown={(event) => event.key === "Escape" && close()}
    >
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3">
        <BrandLogo />

        <div className="hidden items-center gap-1 lg:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href as Route}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate transition hover:bg-paper hover:text-ink"
            >
              {link.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <Link href="/login" className="btn hidden text-slate hover:text-ink sm:inline-flex">
            Log in
          </Link>
          <Link href="/signup" className="btn btn-primary hidden sm:inline-flex">
            Start free
          </Link>
          <button
            type="button"
            className="btn btn-secondary w-10 px-0 lg:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen(!open)}
          >
            {open ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
          </button>
        </div>
      </nav>

      {open ? (
        <div id="site-menu" className="absolute inset-x-0 border-b border-cloud bg-white px-4 py-3 shadow-lift sm:px-6 lg:hidden">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href as Route}
              onClick={close}
              className="block rounded-lg px-3 py-3 text-base font-medium text-ink hover:bg-paper"
            >
              {link.label}
            </Link>
          ))}
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-cloud pt-4 sm:hidden">
            <Link href="/login" className="btn btn-secondary">
              Log in
            </Link>
            <Link href="/signup" className="btn btn-primary">
              Start free
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
