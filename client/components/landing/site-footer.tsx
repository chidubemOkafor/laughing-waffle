import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";

export function SiteFooter() {
  return (
    <footer className="border-t border-cloud px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 sm:flex-row">
        <BrandLogo />
        <nav aria-label="Footer" className="flex items-center gap-6 text-sm font-medium text-slate">
          <Link href="/pricing" className="py-2 transition hover:text-ink">
            Pricing
          </Link>
          <Link href="/login" className="py-2 transition hover:text-ink">
            Log in
          </Link>
          <Link href="/signup" className="py-2 transition hover:text-ink">
            Sign up
          </Link>
        </nav>
        <p className="text-xs text-slate">© {new Date().getFullYear()} LaughingWaffle</p>
      </div>
    </footer>
  );
}
