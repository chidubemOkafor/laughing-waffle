import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-paper px-4 py-16 text-ink">
      <section className="card w-full max-w-xl p-6 text-center sm:p-10">
        <div className="flex justify-center">
          <BrandLogo size="md" />
        </div>

        <p className="eyebrow mt-8">404</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-5xl">This page wandered off.</h1>
        <p className="mx-auto mt-4 max-w-lg text-sm leading-6 text-slate sm:text-base">
          The route you opened does not exist in LaughingWaffle. It may have moved, been deleted, or never been created.
        </p>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="/"
            className="btn btn-primary"
          >
            Go home
          </Link>
          <Link
            href="/dashboard"
            className="btn btn-secondary"
          >
            Open dashboard
          </Link>
        </div>
      </section>
    </main>
  );
}
