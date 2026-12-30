import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, Check } from "lucide-react";
import { PricingPlans } from "@/components/billing/pricing-plans";
import { CodeShowcase } from "@/components/landing/code-showcase";
import {
  EditorVisual,
  FetchVisual,
  ImagesVisual,
  KeysVisual,
  PayloadVisual,
  ProjectsVisual,
  PublishVisual,
  UsageVisual,
  WriteVisual
} from "@/components/landing/feature-visuals";
import { HeroScene } from "@/components/landing/hero-scene";
import { Reveal } from "@/components/landing/reveal";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteNav } from "@/components/landing/site-nav";

const frameworks = [
  "Next.js",
  "Astro",
  "Remix",
  "SvelteKit",
  "Nuxt",
  "Eleventy",
  "React Native",
  "Flutter",
  "SwiftUI",
  "Laravel",
  "Django",
  "Rails",
  "plain fetch()"
];

const steps = [
  {
    number: "01",
    title: "Write",
    text: "A calm rich-text editor with headings, lists, quotes, code blocks and images. Add an excerpt, tags and an author.",
    visual: <WriteVisual />
  },
  {
    number: "02",
    title: "Publish",
    text: "Attach a thumbnail — it goes straight to Cloudinary. Save as a draft or flip it live when it is ready.",
    visual: <PublishVisual />
  },
  {
    number: "03",
    title: "Fetch",
    text: "Generate a key and call one endpoint. Your app gets clean JSON it can render however it likes.",
    visual: <FetchVisual />
  }
];

const endpoints = [
  { method: "GET", path: "/posts?tag=&page=&limit=", text: "List published posts, filter by tag, paginate" },
  { method: "GET", path: "/posts/:slug", text: "Fetch a single post by its slug" },
  { method: "POST", path: "/posts", text: "Create posts from scripts with a content:write key" },
  { method: "POST", path: "/media", text: "Upload images over the API" }
];

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <noscript>
        <style>{`[data-reveal]{opacity:1!important;transform:none!important}`}</style>
      </noscript>

      <SiteNav />

      <main>
        {/* ─── Hero ─────────────────────────────────────────────────── */}
        <section data-hero className="relative isolate overflow-hidden border-b border-cloud bg-paper px-4 sm:px-6 lg:px-8">
          <HeroScene anchorId="waffle-anchor" />

          <div className="relative mx-auto grid max-w-6xl items-center grid-cols-[minmax(0,1fr)] gap-4 pb-8 pt-14 sm:pt-20 lg:min-h-[640px] lg:grid-cols-2 lg:py-16">
            <div className="relative z-10 min-w-0 max-w-xl">
              <h1 className="animate-fade-rise text-[2.5rem] font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-6xl">
                Publish the blog. Keep the API <span className="text-brand">clean.</span>
              </h1>

              <p className="animate-fade-rise mt-6 max-w-lg text-lg leading-8 text-slate">
                Write posts, upload images, generate a key. Your app fetches clean JSON, with no SDK and no
                page-builder payload.
              </p>

              <div className="animate-fade-rise mt-8 flex flex-wrap items-center gap-3">
                <Link href="/signup" className="btn btn-primary btn-lg">
                  Start free
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link href="/pricing" className="btn btn-secondary btn-lg">
                  See pricing
                </Link>
              </div>

              <ul className="animate-fade-rise mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate">
                {["No card required", "Plain REST + JSON", "Scoped API keys"].map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-brand" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            {/* The scene centres and sizes the waffle on this box. */}
            <div
              id="waffle-anchor"
              aria-hidden="true"
              className="pointer-events-none h-[300px] select-none sm:h-[420px] lg:h-[520px]"
            />
          </div>
        </section>

        {/* ─── Works with ──────────────────────────────────────────── */}
        <section aria-label="Works with any stack" className="px-4 py-12 sm:px-6 lg:px-8">
          <p className="text-center text-sm text-slate">Fetch it from anything that speaks HTTP</p>
          <ul className="mx-auto mt-5 flex max-w-4xl flex-wrap justify-center gap-x-8 gap-y-3 text-base font-semibold text-slate">
            {frameworks.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </section>

        {/* ─── How it works ────────────────────────────────────────── */}
        <section id="how-it-works" className="scroll-mt-28 border-t border-cloud px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionHeading
                eyebrow="How it works"
                title="From first draft to fetch() in three steps"
                text="No schema builder to configure, no plugins to install. Write the post, publish it, call the endpoint."
              />
            </Reveal>

            <div className="mt-12">
            <ol className="relative grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-3">
              {steps.map((step, index) => (
                <Reveal key={step.number} as="li" delay={index * 120} className="relative">
                  <div className="card h-full p-6">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-semibold text-brand">{step.number}</span>
                      <h3 className="text-xl font-semibold tracking-tight text-ink">{step.title}</h3>
                    </div>
                    <p className="mt-3 lg:min-h-[72px] text-sm leading-6 text-slate">{step.text}</p>
                    <div className="mt-6">{step.visual}</div>
                  </div>
                </Reveal>
              ))}
            </ol>
            </div>
          </div>
        </section>

        {/* ─── Features ────────────────────────────────────────────── */}
        <section id="features" className="scroll-mt-28 border-t border-cloud bg-paper px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionHeading
                eyebrow="Features"
                title="Everything a blog needs, nothing it doesn't"
              />
            </Reveal>

            <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-6">
              <Reveal className="min-w-0 md:col-span-6 lg:col-span-4 lg:row-span-2">
                <BentoCard
                  title="An editor that does not fight you"
                  text="Headings, lists, quotes, code and images — plus a tidy sidebar for slug, status, category, tags and author. No block widgets, no page-builder config."
                  className="h-full"
                >
                  <EditorVisual />
                </BentoCard>
              </Reveal>
              <Reveal className="min-w-0 md:col-span-3 lg:col-span-2" delay={100}>
                <BentoCard
                  title="Scoped API keys"
                  text="A read key for your frontend, a write key for automation. Revoke either without touching the other."
                >
                  <KeysVisual />
                </BentoCard>
              </Reveal>
              <Reveal className="min-w-0 md:col-span-3 lg:col-span-2" delay={200}>
                <BentoCard
                  title="One account, many projects"
                  text="A product blog, a changelog and a client site — each with its own endpoint, keys and members."
                >
                  <ProjectsVisual />
                </BentoCard>
              </Reveal>
              <Reveal className="min-w-0 md:col-span-2" delay={0}>
                <BentoCard title="Images, handled" text="Thumbnails and inline images live on Cloudinary and arrive as URLs.">
                  <ImagesVisual />
                </BentoCard>
              </Reveal>
              <Reveal className="min-w-0 md:col-span-2" delay={100}>
                <BentoCard title="A payload you can read" text="Flat JSON your components can use directly. No block trees.">
                  <PayloadVisual />
                </BentoCard>
              </Reveal>
              <Reveal className="min-w-0 md:col-span-2" delay={200}>
                <BentoCard title="Usage you can see" text="Requests, posts and storage against your plan, in the dashboard.">
                  <UsageVisual />
                </BentoCard>
              </Reveal>
            </div>
          </div>
        </section>

        {/* ─── Developers ──────────────────────────────────────────── */}
        <section id="developers" className="scroll-mt-16 border-t border-cloud px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-2 lg:items-center lg:gap-16">
            <Reveal className="min-w-0">
              <SectionHeading
                eyebrow="Developers"
                title="The content endpoint is the product"
                text="Keep editors in LaughingWaffle and your app in your codebase. One authenticated GET returns everything you need, with no GraphQL schema and no client SDK."
              />

              <ul className="mt-8 divide-y divide-cloud border-y border-cloud">
                {endpoints.map((endpoint) => (
                  <li key={endpoint.method + endpoint.path} className="py-3.5">
                    <code className="flex flex-wrap items-center gap-2 font-mono text-[13px] text-ink">
                      <span className="rounded-md bg-brand-soft px-1.5 py-0.5 text-[11px] font-semibold text-brand-dark">
                        {endpoint.method}
                      </span>
                      <span className="min-w-0 break-all">{endpoint.path}</span>
                    </code>
                    <p className="mt-1.5 text-sm text-slate">{endpoint.text}</p>
                  </li>
                ))}
              </ul>
            </Reveal>

            <Reveal className="min-w-0" delay={150}>
              <CodeShowcase />
            </Reveal>
          </div>
        </section>

        {/* ─── Pricing ─────────────────────────────────────────────── */}
        <section id="pricing" className="scroll-mt-16 border-t border-cloud bg-paper px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow">Pricing</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              Start free, pay when your API matters
            </h2>
            <p className="mt-4 text-base leading-7 text-slate sm:text-lg">
              Every account starts free. When the traffic shows up, Pro gives you room to grow.
            </p>
          </div>
          <div className="mt-10">
            <PricingPlans />
          </div>
        </section>

        {/* ─── Final CTA ───────────────────────────────────────────── */}
        <section className="border-t border-cloud px-4 py-20 text-center sm:px-6 lg:px-8">
          <h2 className="mx-auto max-w-2xl text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            If it feels too heavy, it is not doing its job
          </h2>
          <p className="mx-auto mt-4 max-w-md text-base text-slate">
            No card required. One real post is enough to know.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/signup" className="btn btn-primary btn-lg">
              Start free
            </Link>
            <Link href="/login" className="btn btn-secondary btn-lg">
              Log in
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

function SectionHeading({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) {
  return (
    <div className="max-w-2xl">
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{title}</h2>
      {text ? <p className="mt-4 max-w-xl text-base leading-7 text-slate sm:text-lg">{text}</p> : null}
    </div>
  );
}

function BentoCard({
  title,
  text,
  children,
  className = ""
}: {
  title: string;
  text: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <article
      className={`card flex h-full min-w-0 flex-col p-6 ${className}`}
    >
      <h3 className="text-lg font-semibold text-ink">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-slate">{text}</p>
      <div className="mt-6 flex-1">{children}</div>
    </article>
  );
}
