import Link from "next/link";
import type { Route } from "next";
import { BrandLogo } from "@/components/brand-logo";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { withNext } from "@/lib/next-path";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  const nextPath = Array.isArray(next) ? next[0] : next;

  return (
    <AuthShell>
      <section className="card p-6 sm:p-8">
        <div className="mb-6">
          <BrandLogo size="md" />
          <h1 className="mt-6 text-2xl font-semibold text-ink">Sign in</h1>
          <p className="mt-2 text-sm text-slate">Use your email and password to continue.</p>
        </div>

        <LoginForm />

        <p className="mt-6 text-center text-sm text-slate">
          No account?{" "}
          <Link href={withNext("/signup", nextPath) as Route} className="font-semibold text-ink">
            Create one
          </Link>
        </p>
      </section>
    </AuthShell>
  );
}
