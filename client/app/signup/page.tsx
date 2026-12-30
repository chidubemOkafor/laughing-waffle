import Link from "next/link";
import type { Route } from "next";
import { BrandLogo } from "@/components/brand-logo";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignupForm } from "@/components/auth/signup-form";
import { withNext } from "@/lib/next-path";

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  const nextPath = Array.isArray(next) ? next[0] : next;

  return (
    <AuthShell>
      <section className="card p-6 sm:p-8">
        <div className="mb-6">
          <BrandLogo size="md" />
          <h1 className="mt-6 text-2xl font-semibold text-ink">Create account</h1>
          <p className="mt-2 text-sm text-slate">Start with email and password.</p>
        </div>

        <SignupForm />

        <p className="mt-6 text-center text-sm text-slate">
          Already have an account?{" "}
          <Link href={withNext("/login", nextPath) as Route} className="font-semibold text-ink">
            Sign in
          </Link>
        </p>
      </section>
    </AuthShell>
  );
}
