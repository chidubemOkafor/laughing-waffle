"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const links = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#features", label: "Features" },
  { href: "#developers", label: "Developers" }
];

export function SiteNav() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5 sm:pt-5">
      <nav
        aria-label="Main"
        className={[
          "pointer-events-auto mx-auto flex max-w-6xl items-center justify-between gap-3 rounded-full py-2 pl-3 pr-2 transition-all duration-500",
          scrolled
            ? "border border-white/10 bg-[#0d0e13]/75 shadow-[0_18px_50px_-20px_rgba(0,0,0,0.6)] backdrop-blur-xl"
            : "border border-transparent bg-transparent"
        ].join(" ")}
      >
        <Link href="/" className="group flex items-center gap-2.5" aria-label="LaughingWaffle home">
          <span className="relative h-9 w-9 overflow-hidden rounded-full ring-1 ring-white/15 transition-transform duration-500 group-hover:rotate-[18deg]">
            <img src="/laughingwaffle-logo.png" alt="" className="h-full w-full object-cover" />
          </span>
          <span className="text-[17px] font-extrabold tracking-tight text-[#fff4e3]">
            laughing<span className="text-amber">waffle</span>
          </span>
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="rounded-full px-4 py-2 text-sm font-medium text-white/65 transition hover:bg-white/[0.06] hover:text-white"
            >
              {link.label}
            </a>
          ))}
          <Link
            href="/pricing"
            className="rounded-full px-4 py-2 text-sm font-medium text-white/65 transition hover:bg-white/[0.06] hover:text-white"
          >
            Pricing
          </Link>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <Link
            href="/login"
            className="rounded-full px-3 py-2 text-sm font-semibold text-white/75 transition hover:text-white sm:px-4"
          >
            Log in
          </Link>
          <Link
            href="/signup"
            className="group inline-flex h-10 items-center gap-1.5 rounded-full bg-coral px-4 text-sm font-bold text-white shadow-[0_8px_24px_-8px_rgba(255,107,90,0.8)] transition hover:bg-[#ff7d6d] sm:px-5"
          >
            Start free
            <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">
              →
            </span>
          </Link>
        </div>
      </nav>
    </header>
  );
}
