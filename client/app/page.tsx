import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, ArrowUpRight, Check, MousePointerClick } from "lucide-react";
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
import { SiteNav } from "@/components/landing/site-nav";
import { plans } from "@/lib/plans";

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
  const pro = plans.find((plan) => plan.name === "Pro") ?? plans[0];

  return (
    <div className="min-h-screen overflow-x-clip">
      <noscript>
        <style>{`[data-reveal]{opacity:1!important;transform:none!important}`}</style>
      </noscript>

      <SiteNav />

      <main>
        {/* ─── Hero ─────────────────────────────────────────────────── */}
        <section
          data-hero
          className="relative isolate mx-2 mt-2 overflow-hidden rounded-[28px] bg-[#0a0b0f] text-white sm:mx-3 sm:mt-3 sm:rounded-[40px]"
        >
          <div aria-hidden="true" className="absolute inset-0 -z-10">
            <div className="absolute inset-0 bg-[radial-gradient(55%_60%_at_74%_62%,rgba(244,160,64,0.20),transparent_70%)]" />
            <div className="animate-ambient-drift absolute -left-48 -top-48 h-[38rem] w-[38rem] rounded-full bg-coral/20 blur-[130px]" />
            <div className="absolute -right-40 -top-32 h-[32rem] w-[32rem] rounded-full bg-sky/15 blur-[130px]" />
            <div className="hero-grid absolute inset-0" />
            <div className="hero-noise absolute inset-0 opacity-[0.05] mix-blend-overlay" />
          </div>

          <HeroScene anchorId="waffle-anchor" />

          {/* Keeps the copy legible where the scene runs behind it. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(10,11,15,0.75)_0%,rgba(10,11,15,0.25)_45%,transparent_62%)] lg:bg-[linear-gradient(90deg,rgba(10,11,15,0.8)_0%,rgba(10,11,15,0.45)_32%,transparent_55%)]"
          />

          <div className="relative mx-auto grid min-h-[calc(100svh-1rem)] max-w-6xl items-center gap-2 px-5 pb-8 pt-28 sm:px-8 sm:pt-32 lg:min-h-[max(760px,calc(100svh-1.5rem))] lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] lg:pb-16 lg:pt-28">
            <div className="relative z-10 max-w-[38rem]">
              <Link
                href="/pricing"
                className="animate-fade-rise group inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] py-1 pl-1 pr-3 text-xs font-medium text-white/70 backdrop-blur transition hover:border-white/20 hover:text-white"
              >
                <span className="rounded-full bg-coral/20 px-2 py-0.5 font-bold text-[#ff9a8d]">New</span>
                Pro — 500k API requests for {pro.price}/mo
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>

              <h1 className="animate-fade-rise animation-delay-100 mt-7 font-display text-[clamp(2.6rem,5.4vw,4.4rem)] font-black leading-[0.95] tracking-[-0.035em] text-[#fff4e3]">
                Publish the blog.
                <br />
                Keep the API <span className="text-gradient-warm pr-2 italic">clean.</span>
              </h1>

              <p className="animate-fade-rise animation-delay-200 mt-7 max-w-[30rem] text-[17px] leading-8 text-white/60 sm:text-lg">
                Write posts, upload images, generate a key. Your app fetches clean JSON — no SDK, no page-builder
                payload, nothing else ships with it.
              </p>

              <div className="animate-fade-rise animation-delay-300 mt-9 flex flex-wrap items-center gap-3">
                <Link
                  href="/signup"
                  className="btn-sheen group inline-flex h-12 items-center gap-2 rounded-full bg-coral px-6 text-sm font-bold text-white shadow-[0_14px_40px_-12px_rgba(255,107,90,0.9)] transition hover:-translate-y-0.5 hover:bg-[#ff7d6d]"
                >
                  Start free
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
                <a
                  href="#developers"
                  className="inline-flex h-12 items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-6 font-mono text-[13px] font-medium text-white/80 backdrop-blur transition hover:border-white/25 hover:bg-white/[0.08] hover:text-white"
                >
                  <span className="text-[#5fd8c9]">GET</span> /posts
                </a>
              </div>

              <ul className="animate-fade-rise animation-delay-500 mt-9 flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-white/50">
                {["No card required", "Plain REST + JSON", "Scoped API keys"].map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-[#5fd8c9]" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            {/* The scene centres and sizes the waffle on this box. */}
            <div
              id="waffle-anchor"
              aria-hidden="true"
              className="pointer-events-none relative h-[330px] select-none sm:h-[440px] lg:-mr-20 lg:h-[600px]"
            >
              <div className="animate-fade-rise absolute left-0 top-[6%] hidden animation-delay-500 sm:block lg:-left-6">
                <div className="animate-float-slow flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] px-3.5 py-2.5 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.8)] backdrop-blur-md">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal opacity-60" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-teal" />
                  </span>
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/40">post.published</p>
                    <p className="text-[13px] font-semibold text-white/90">Launch notes — December</p>
                  </div>
                </div>
              </div>

              <div className="animate-fade-rise absolute bottom-[8%] right-0 hidden animation-delay-500 sm:block lg:right-4">
                <div className="animate-float-slower rounded-2xl border border-white/10 bg-[#0d0e13]/70 px-3.5 py-2.5 font-mono text-[11px] shadow-[0_20px_50px_-20px_rgba(0,0,0,0.8)] backdrop-blur-md">
                  <p className="text-white/70">
                    <span className="text-[#5fd8c9]">GET</span> /v1/projects/blog/posts
                  </p>
                  <p className="mt-1 text-white/40">
                    <span className="rounded bg-teal/20 px-1.5 py-0.5 text-[#5fd8c9]">200</span>
                    <span className="ml-2">content:read</span>
                  </p>
                </div>
              </div>
            </div>
          </div>

          <p className="pointer-events-none absolute bottom-5 right-6 hidden items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-white/30 sm:flex lg:bottom-7 lg:right-9">
            <MousePointerClick className="h-3.5 w-3.5" aria-hidden="true" />
            Hover &amp; click the waffle
          </p>
        </section>

        {/* ─── Works with ──────────────────────────────────────────── */}
        <section aria-label="Works with any stack" className="py-14 sm:py-16">
          <p className="px-4 text-center text-[11px] font-bold uppercase tracking-[0.24em] text-slate">
            Fetch it from anything that speaks HTTP
          </p>
          <div className="marquee mt-7 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]">
            <div className="animate-marquee flex w-max items-center">
              {[...frameworks, ...frameworks].map((name, index) => (
                <span
                  key={`${name}-${index}`}
                  aria-hidden={index >= frameworks.length ? true : undefined}
                  className="flex items-center gap-10 pr-10 font-display text-2xl font-semibold tracking-tight text-slate/80 sm:text-[28px]"
                >
                  {name}
                  <span className="text-base text-amber">✦</span>
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* ─── How it works ────────────────────────────────────────── */}
        <section id="how-it-works" className="scroll-mt-28 px-4 pb-24 pt-10 sm:px-6 lg:px-8 lg:pb-32">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionHeading
                eyebrow="How it works"
                title={
                  <>
                    From first draft to <span className="italic text-coral">fetch()</span> in three steps.
                  </>
                }
                text="No schema builder to configure, no plugins to install. Write the post, publish it, call the endpoint."
              />
            </Reveal>

            <div className="relative mt-16">
              <div
                aria-hidden="true"
                className="absolute left-[16%] right-[16%] top-[46px] hidden border-t-2 border-dashed border-cloud lg:block"
              />
            <ol className="relative grid gap-5 lg:grid-cols-3">
              {steps.map((step, index) => (
                <Reveal key={step.number} as="li" delay={index * 120} className="relative">
                  <div className="group h-full rounded-[28px] border border-cloud bg-white/70 p-6 shadow-soft backdrop-blur transition duration-500 hover:-translate-y-1 hover:shadow-[0_30px_70px_-30px_rgba(16,19,24,0.35)]">
                    <div className="flex items-center gap-3">
                      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-ink font-mono text-sm font-bold text-amber shadow-[0_10px_24px_-10px_rgba(16,19,24,0.6)]">
                        {step.number}
                      </span>
                      <h3 className="font-display text-2xl font-black tracking-tight text-ink">{step.title}</h3>
                    </div>
                    <p className="mt-4 min-h-[72px] text-sm leading-6 text-slate">{step.text}</p>
                    <div className="mt-6">{step.visual}</div>
                  </div>
                </Reveal>
              ))}
            </ol>
            </div>
          </div>
        </section>

        {/* ─── Features ────────────────────────────────────────────── */}
        <section id="features" className="scroll-mt-28 px-4 pb-24 sm:px-6 lg:px-8 lg:pb-32">
          <div className="mx-auto max-w-6xl">
            <Reveal>
              <SectionHeading
                eyebrow="Features"
                title={
                  <>
                    Everything a blog needs.
                    <br className="hidden sm:block" /> <span className="text-slate">Nothing it doesn&apos;t.</span>
                  </>
                }
              />
            </Reveal>

            <div className="mt-14 grid gap-4 md:grid-cols-6">
              <Reveal className="md:col-span-6 lg:col-span-4 lg:row-span-2">
                <BentoCard
                  title="An editor that does not fight you"
                  text="Headings, lists, quotes, code and images — plus a tidy sidebar for slug, status, category, tags and author. No block widgets, no page-builder config."
                  className="h-full"
                >
                  <EditorVisual />
                </BentoCard>
              </Reveal>
              <Reveal className="md:col-span-3 lg:col-span-2" delay={100}>
                <BentoCard
                  title="Scoped API keys"
                  text="A read key for your frontend, a write key for automation. Revoke either without touching the other."
                >
                  <KeysVisual />
                </BentoCard>
              </Reveal>
              <Reveal className="md:col-span-3 lg:col-span-2" delay={200}>
                <BentoCard
                  title="One account, many projects"
                  text="A product blog, a changelog and a client site — each with its own endpoint, keys and members."
                >
                  <ProjectsVisual />
                </BentoCard>
              </Reveal>
              <Reveal className="md:col-span-2" delay={0}>
                <BentoCard title="Images, handled" text="Thumbnails and inline images live on Cloudinary and arrive as URLs.">
                  <ImagesVisual />
                </BentoCard>
              </Reveal>
              <Reveal className="md:col-span-2" delay={100}>
                <BentoCard title="A payload you can read" text="Flat JSON your components can use directly. No block trees.">
                  <PayloadVisual />
                </BentoCard>
              </Reveal>
              <Reveal className="md:col-span-2" delay={200}>
                <BentoCard title="Usage you can see" text="Requests, posts and storage against your plan, in the dashboard.">
                  <UsageVisual />
                </BentoCard>
              </Reveal>
            </div>
          </div>
        </section>

        {/* ─── Developers ──────────────────────────────────────────── */}
        <section id="developers" className="scroll-mt-20 px-2 sm:px-3">
          <div className="relative isolate overflow-hidden rounded-[28px] bg-[#0a0b0f] px-5 py-20 text-white sm:rounded-[40px] sm:px-8 lg:py-28">
            <div aria-hidden="true" className="absolute inset-0 -z-10">
              <div className="absolute -right-40 top-10 h-[34rem] w-[34rem] rounded-full bg-coral/15 blur-[130px]" />
              <div className="absolute -bottom-40 -left-24 h-[30rem] w-[30rem] rounded-full bg-teal/15 blur-[130px]" />
              <div className="hero-grid absolute inset-0 opacity-70" />
            </div>

            <div className="mx-auto grid max-w-6xl gap-14 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:items-center lg:gap-16">
              <Reveal>
                <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em] text-[#ff9a8d]">
                  <span className="h-px w-6 bg-coral/60" />
                  For developers
                </p>
                <h2 className="mt-5 font-display text-4xl font-black leading-[1.02] tracking-[-0.03em] text-[#fff4e3] sm:text-5xl lg:text-[3.4rem]">
                  The content endpoint <span className="text-gradient-warm pr-1 italic">is</span> the product.
                </h2>
                <p className="mt-6 max-w-md text-base leading-7 text-white/55 sm:text-lg sm:leading-8">
                  Keep editors in LaughingWaffle and your app in your codebase. One authenticated GET returns
                  everything you need — no GraphQL schema, no client SDK.
                </p>

                <ul className="mt-10 space-y-2.5">
                  {endpoints.map((endpoint) => (
                    <li
                      key={endpoint.method + endpoint.path}
                      className="group flex flex-col gap-1 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-4 py-3 transition hover:border-white/15 hover:bg-white/[0.05] sm:flex-row sm:items-center sm:gap-4"
                    >
                      <code className="flex shrink-0 items-center gap-2 font-mono text-[12.5px] text-white/85 sm:w-[15.5rem]">
                        <span
                          className={[
                            "rounded-md px-1.5 py-0.5 text-[10px] font-bold",
                            endpoint.method === "GET" ? "bg-teal/20 text-[#5fd8c9]" : "bg-coral/20 text-[#ff9a8d]"
                          ].join(" ")}
                        >
                          {endpoint.method}
                        </span>
                        {endpoint.path}
                      </code>
                      <span className="text-[13px] text-white/45">{endpoint.text}</span>
                    </li>
                  ))}
                </ul>
              </Reveal>

              <Reveal delay={150}>
                <CodeShowcase />
              </Reveal>
            </div>
          </div>
        </section>

        {/* ─── Pricing ─────────────────────────────────────────────── */}
        <section className="px-4 py-24 sm:px-6 lg:px-8 lg:py-32">
          <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)] lg:items-center lg:gap-20">
            <Reveal>
              <SectionHeading
                eyebrow="Pricing"
                title="Start free. Pay when your API matters."
                text="Every account starts free — no card required. When the traffic shows up, Pro gives you room for more projects, posts and requests."
              />
              <Link
                href="/pricing"
                className="group mt-8 inline-flex items-center gap-1.5 text-sm font-bold text-ink transition hover:text-coral"
              >
                See full pricing
                <ArrowUpRight
                  className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </Reveal>

            <Reveal delay={120}>
              <div className="relative rounded-[32px] bg-[linear-gradient(140deg,#ff6b5a,#f4b740_45%,rgba(244,183,64,0.15)_75%,#23b8a9)] p-px shadow-[0_40px_90px_-40px_rgba(255,107,90,0.55)]">
                <article className="relative overflow-hidden rounded-[31px] bg-white p-7 sm:p-9">
                  <div
                    aria-hidden="true"
                    className="absolute -right-24 -top-24 h-64 w-64 rounded-full bg-amber/20 blur-3xl"
                  />
                  <div className="relative flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-slate">{pro.audience}</p>
                      <h3 className="mt-1 text-2xl font-black text-ink">{pro.name}</h3>
                    </div>
                    <span className="rounded-full bg-coral/10 px-3 py-1 text-xs font-bold text-coral">Most popular</span>
                  </div>
                  <div className="relative mt-6 flex items-end gap-2">
                    <span className="font-display text-6xl font-black tracking-tight text-ink">{pro.price}</span>
                    <span className="pb-2 text-sm font-medium text-slate">{pro.period}</span>
                  </div>
                  <p className="relative mt-4 text-sm leading-6 text-slate">{pro.description}</p>

                  <dl className="relative mt-7 grid grid-cols-2 gap-2.5">
                    {pro.limits.map((limit) => (
                      <div key={limit.label} className="rounded-2xl border border-cloud bg-paper/70 p-3.5">
                        <dt className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate">{limit.label}</dt>
                        <dd className="mt-1 text-base font-black text-ink">{limit.value}</dd>
                      </div>
                    ))}
                  </dl>

                  <ul className="relative mt-7 grid gap-2.5 sm:grid-cols-2">
                    {pro.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2.5 text-sm text-slate">
                        <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-teal/15">
                          <Check className="h-2.5 w-2.5 text-teal" strokeWidth={3} aria-hidden="true" />
                        </span>
                        {feature}
                      </li>
                    ))}
                  </ul>

                  <Link
                    href="/signup"
                    className="btn-sheen relative mt-8 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink text-sm font-bold text-white transition hover:-translate-y-0.5"
                  >
                    Start free, upgrade anytime
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </article>
              </div>
            </Reveal>
          </div>
        </section>

        {/* ─── Final CTA ───────────────────────────────────────────── */}
        <section className="px-2 sm:px-3">
          <Reveal>
            <div className="relative isolate overflow-hidden rounded-[28px] bg-[linear-gradient(135deg,#ff6b5a_0%,#ff8a4c_45%,#f4b740_100%)] px-6 py-20 text-center sm:rounded-[40px] sm:py-28">
              <div
                aria-hidden="true"
                className="waffle-pattern absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_center,#000_20%,transparent_70%)]"
              />
              <div className="mx-auto max-w-2xl">
                <span className="animate-soft-float mx-auto block h-20 w-20 overflow-hidden rounded-full bg-white/30 shadow-[0_20px_50px_-15px_rgba(120,40,0,0.6)] ring-4 ring-white/40">
                  <img src="/laughingwaffle-logo.png" alt="" className="h-full w-full object-cover" />
                </span>
                <h2 className="mt-8 font-display text-4xl font-black leading-[1.02] tracking-[-0.03em] text-[#1b0f08] sm:text-6xl">
                  If it feels too heavy, it is not doing its job.
                </h2>
                <p className="mx-auto mt-5 max-w-md text-base font-medium text-[#1b0f08]/70">
                  No card required. One real post is enough to know.
                </p>
                <div className="mt-9 flex flex-wrap justify-center gap-3">
                  <Link
                    href="/signup"
                    className="btn-sheen group inline-flex h-12 items-center gap-2 rounded-full bg-[#14100d] px-7 text-sm font-bold text-white shadow-[0_18px_40px_-14px_rgba(40,10,0,0.7)] transition hover:-translate-y-0.5"
                  >
                    Start free
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex h-12 items-center rounded-full border border-[#1b0f08]/15 bg-white/25 px-7 text-sm font-bold text-[#1b0f08] backdrop-blur transition hover:bg-white/40"
                  >
                    Log in
                  </Link>
                </div>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="px-4 pb-10 pt-12 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 sm:flex-row">
          <Link href="/" className="flex items-center gap-2.5" aria-label="LaughingWaffle home">
            <span className="h-8 w-8 overflow-hidden rounded-full border border-cloud">
              <img src="/laughingwaffle-logo.png" alt="" className="h-full w-full object-cover" />
            </span>
            <span className="text-base font-extrabold tracking-tight text-ink">
              laughing<span className="text-[#e8961e]">waffle</span>
            </span>
          </Link>
          <nav aria-label="Footer" className="flex items-center gap-6 text-sm font-medium text-slate">
            <Link href="/pricing" className="transition hover:text-ink">
              Pricing
            </Link>
            <Link href="/login" className="transition hover:text-ink">
              Log in
            </Link>
            <Link href="/signup" className="transition hover:text-ink">
              Sign up
            </Link>
          </nav>
          <p className="text-xs text-slate">© {new Date().getFullYear()} LaughingWaffle</p>
        </div>
      </footer>
    </div>
  );
}

function SectionHeading({ eyebrow, title, text }: { eyebrow: string; title: ReactNode; text?: string }) {
  return (
    <div className="max-w-2xl">
      <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em] text-coral">
        <span className="h-px w-6 bg-coral/60" />
        {eyebrow}
      </p>
      <h2 className="mt-5 font-display text-4xl font-black leading-[1.03] tracking-[-0.03em] text-ink sm:text-5xl lg:text-[3.4rem]">
        {title}
      </h2>
      {text ? <p className="mt-5 max-w-xl text-base leading-7 text-slate sm:text-lg sm:leading-8">{text}</p> : null}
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
      className={`group flex h-full flex-col rounded-[28px] border border-cloud bg-white/70 p-6 shadow-soft backdrop-blur transition duration-500 hover:-translate-y-1 hover:shadow-[0_30px_70px_-30px_rgba(16,19,24,0.35)] sm:p-7 ${className}`}
    >
      <h3 className="text-lg font-bold tracking-tight text-ink">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-slate">{text}</p>
      <div className="mt-6 flex-1">{children}</div>
    </article>
  );
}
