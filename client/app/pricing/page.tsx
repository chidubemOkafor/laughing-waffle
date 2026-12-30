import type { Metadata } from "next";
import { PricingPlans } from "@/components/billing/pricing-plans";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteNav } from "@/components/landing/site-nav";

export const metadata: Metadata = {
  title: "Pricing | LaughingWaffle",
  description: "Start free. Pro is $30 per month, or $300 per year with two months free."
};

const questions = [
  {
    question: "Can I cancel?",
    answer: "Yes, from the Billing page at any time. Pro stays on until the end of the period you already paid for."
  },
  {
    question: "How do payments work?",
    answer: "Prices are in US dollars and checkout charges the naira equivalent. Paystack handles the payment, so your card details never touch our servers."
  },
  {
    question: "What does annual billing save?",
    answer: "$300 per year instead of $360, which is the same as two months free."
  }
];

export default function PricingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteNav />
      <main className="flex-1">
        <section className="border-b border-cloud bg-paper px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h1 className="text-4xl font-semibold tracking-tight text-ink sm:text-5xl">Simple pricing</h1>
            <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-slate sm:text-lg">
              Start free and move to Pro when you need more projects, posts, API requests or image storage.
            </p>
          </div>
          <div className="mt-10">
            <PricingPlans />
          </div>
        </section>

        <section className="px-4 py-16 sm:px-6 lg:px-8">
          <dl className="mx-auto grid max-w-4xl gap-8 md:grid-cols-3">
            {questions.map((item) => (
              <div key={item.question}>
                <dt className="font-semibold text-ink">{item.question}</dt>
                <dd className="mt-2 text-sm leading-6 text-slate">{item.answer}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
