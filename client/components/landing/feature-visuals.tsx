import { KeyRound } from "lucide-react";

/* Small, static product illustrations for the landing page. Built from real
   UI pieces (not screenshots) so they stay crisp and follow the colour mode. */

const toolbar = ["H2", "B", "I", "•", "“", "</>", "↗"];

export function WriteVisual() {
  return (
    <div className="rounded-2xl border border-cloud bg-paper/80 p-4">
      <div className="flex flex-wrap gap-1">
        {toolbar.map((item, index) => (
          <span
            key={item}
            className={[
              "grid h-6 min-w-6 place-items-center rounded-md px-1.5 font-mono text-[10px] font-semibold",
              index === 1 ? "bg-ink text-white" : "bg-white text-slate"
            ].join(" ")}
          >
            {item}
          </span>
        ))}
      </div>
      <p className="mt-4 font-display text-xl font-bold tracking-tight text-ink">
        Launch notes — December
        <span className="animate-caret ml-0.5 inline-block h-5 w-[2px] translate-y-0.5 bg-coral" />
      </p>
      <div className="mt-3 space-y-2">
        <div className="h-1.5 w-[94%] rounded-full bg-cloud" />
        <div className="h-1.5 w-[80%] rounded-full bg-cloud" />
        <div className="h-1.5 w-[88%] rounded-full bg-cloud" />
      </div>
      <div className="mt-4 flex gap-1.5">
        {["product", "updates"].map((tag) => (
          <span key={tag} className="rounded-full bg-coral/10 px-2.5 py-1 text-[11px] font-semibold text-coral">
            #{tag}
          </span>
        ))}
      </div>
    </div>
  );
}

export function PublishVisual() {
  return (
    <div className="rounded-2xl border border-cloud bg-paper/80 p-4">
      <div className="flex items-center gap-3">
        <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-[linear-gradient(135deg,#f4b740,#ff6b5a)]">
          <div className="waffle-pattern absolute inset-0 opacity-60 [background-size:14px_14px]" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-mono text-[11px] text-slate">cover.jpg</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-cloud">
            <div className="h-full w-full rounded-full bg-teal" />
          </div>
          <p className="mt-1.5 text-[11px] font-semibold text-teal">Uploaded to Cloudinary</p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 rounded-xl border border-cloud bg-white p-1 text-xs font-bold">
        <span className="rounded-lg py-2 text-center text-slate">Draft</span>
        <span className="flex items-center justify-center gap-1.5 rounded-lg bg-teal py-2 text-white shadow-[0_6px_16px_-6px_rgba(35,184,169,0.9)]">
          <span className="h-1.5 w-1.5 rounded-full bg-white" />
          Published
        </span>
      </div>
    </div>
  );
}

export function FetchVisual() {
  return (
    <div className="rounded-2xl bg-ink p-4 font-mono text-[11.5px] leading-6 text-white/70">
      <p>
        <span className="text-[#5fd8c9]">GET</span> /v1/projects/blog/posts
      </p>
      <p className="text-white/40">
        ← <span className="text-[#5fd8c9]">200 OK</span> · application/json
      </p>
      <div className="mt-2 rounded-lg bg-white/[0.04] px-3 py-2">
        <p>
          {"{ "}
          <span className="text-[#9dbcff]">&quot;data&quot;</span>: [{"{"}
        </p>
        <p className="pl-4">
          <span className="text-[#9dbcff]">&quot;title&quot;</span>:{" "}
          <span className="text-[#ffd08a]">&quot;Launch notes…&quot;</span>
        </p>
        <p>{"}] }"}</p>
      </div>
    </div>
  );
}

/* ─── Bento visuals ─────────────────────────────────────────────────────── */

export function EditorVisual() {
  return (
    <div className="overflow-hidden rounded-2xl border border-cloud bg-white shadow-[0_30px_60px_-30px_rgba(16,19,24,0.35)]">
      <div className="flex items-center justify-between border-b border-cloud px-4 py-2.5">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-coral/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber/70" />
          <span className="h-2.5 w-2.5 rounded-full bg-teal/70" />
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-lg border border-cloud px-2.5 py-1 text-[11px] font-semibold text-slate">Save draft</span>
          <span className="rounded-lg bg-coral px-2.5 py-1 text-[11px] font-bold text-white">Publish</span>
        </div>
      </div>

      <div className="grid sm:grid-cols-[minmax(0,1fr)_190px]">
        <div className="p-5">
          <div className="flex flex-wrap gap-1 border-b border-cloud pb-3">
            {["H1", "H2", "H3", "B", "I", "U", "S", "•", "1.", "“", "</>", "img"].map((item, index) => (
              <span
                key={item}
                className={[
                  "grid h-6 min-w-6 place-items-center rounded-md px-1.5 font-mono text-[10px] font-semibold",
                  index === 1 ? "bg-ink text-white" : "bg-paper text-slate"
                ].join(" ")}
              >
                {item}
              </span>
            ))}
          </div>
          <p className="mt-5 font-display text-2xl font-black tracking-tight text-ink sm:text-[28px]">
            Launch notes — December
          </p>
          <p className="mt-2 text-sm leading-6 text-slate">
            Everything we shipped this month, from scoped keys to faster image uploads.
          </p>
          <p className="mt-5 text-sm font-bold text-ink">What shipped</p>
          <ul className="mt-2 space-y-1.5 text-sm text-slate">
            <li className="flex gap-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-coral" />
              Read and write keys, scoped per project
            </li>
            <li className="flex gap-2">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-coral" />
              Tag filters on the posts endpoint
            </li>
          </ul>
          <blockquote className="mt-4 border-l-2 border-amber pl-3 text-sm italic text-slate">
            “It took one afternoon to move the whole blog.”
          </blockquote>
          <div className="relative mt-5 h-24 overflow-hidden rounded-xl bg-[linear-gradient(120deg,#ffd98c,#ff8a5c_55%,#5b8def)]">
            <div className="waffle-pattern absolute inset-0 opacity-40 [background-size:22px_22px]" />
          </div>
        </div>

        <aside className="space-y-4 border-t border-cloud bg-paper/60 p-4 sm:border-l sm:border-t-0">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate">Status</p>
            <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-teal/15 px-2.5 py-1 text-[11px] font-bold text-teal">
              <span className="h-1.5 w-1.5 rounded-full bg-teal" />
              Published
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate">Slug</p>
            <p className="mt-1.5 truncate rounded-lg border border-cloud bg-white px-2 py-1.5 font-mono text-[11px] text-ink">
              launch-notes-december
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate">Category</p>
            <p className="mt-1.5 text-xs font-semibold text-ink">Product</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate">Tags</p>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {["product", "updates"].map((tag) => (
                <span key={tag} className="rounded-full bg-coral/10 px-2 py-0.5 text-[10px] font-semibold text-coral">
                  {tag}
                </span>
              ))}
            </div>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate">Author</p>
            <div className="mt-1.5 flex items-center gap-2">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-[linear-gradient(135deg,#f4b740,#ff6b5a)] text-[10px] font-bold text-white">
                A
              </span>
              <span className="text-xs font-semibold text-ink">Ada</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export function KeysVisual() {
  const keys = [
    { name: "Frontend", prefix: "lw_live_8f2k…", scope: "content:read", tone: "bg-teal/15 text-teal" },
    { name: "Automation", prefix: "lw_live_q93m…", scope: "content:write", tone: "bg-coral/10 text-coral" }
  ];
  return (
    <div className="space-y-2">
      {keys.map((key) => (
        <div key={key.name} className="flex items-center gap-3 rounded-2xl border border-cloud bg-paper/70 p-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-ink shadow-sm">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-ink">{key.name}</p>
            <p className="truncate font-mono text-[11px] text-slate">{key.prefix}</p>
          </div>
          <span className={`shrink-0 rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold ${key.tone}`}>
            {key.scope}
          </span>
        </div>
      ))}
    </div>
  );
}

export function ProjectsVisual() {
  const projects = [
    { slug: "blog", dot: "bg-coral", posts: "48 posts" },
    { slug: "changelog", dot: "bg-teal", posts: "112 posts" },
    { slug: "client-site", dot: "bg-sky", posts: "9 posts" }
  ];
  return (
    <div className="relative">
      {projects.map((project, index) => (
        <div
          key={project.slug}
          className="relative flex items-center gap-3 rounded-2xl border border-cloud bg-white p-3 shadow-sm"
          style={{ marginTop: index === 0 ? 0 : 8, marginLeft: index * 10, marginRight: (2 - index) * 10 }}
        >
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${project.dot}`} />
          <p className="min-w-0 flex-1 truncate font-mono text-xs text-ink">/projects/{project.slug}</p>
          <span className="shrink-0 text-[11px] font-semibold text-slate">{project.posts}</span>
        </div>
      ))}
    </div>
  );
}

export function ImagesVisual() {
  const tiles = [
    "bg-[linear-gradient(135deg,#ffd98c,#ff8a5c)]",
    "bg-[linear-gradient(135deg,#5b8def,#23b8a9)]",
    "bg-[linear-gradient(135deg,#ff6b5a,#f4b740)]",
    "bg-[linear-gradient(135deg,#23b8a9,#ffd98c)]",
    "bg-[linear-gradient(135deg,#101318,#5b8def)]"
  ];
  return (
    <div className="grid grid-cols-3 gap-2">
      {tiles.map((tile, index) => (
        <div key={index} className={`relative aspect-[4/3] overflow-hidden rounded-xl ${tile}`}>
          <div className="waffle-pattern absolute inset-0 opacity-30 [background-size:12px_12px]" />
        </div>
      ))}
      <div className="grid aspect-[4/3] place-items-center rounded-xl border border-dashed border-slate/40 text-lg text-slate">
        +
      </div>
    </div>
  );
}

export function PayloadVisual() {
  const fields = ["id", "title", "slug", "excerpt", "category", "tags", "thumbnail", "authors", "readTimeMinutes", "publishedAt"];
  return (
    <div className="flex flex-wrap gap-1.5">
      {fields.map((field, index) => (
        <span
          key={field}
          className={[
            "rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-medium",
            index % 4 === 1 ? "border-sky/30 bg-sky/10 text-sky" : "border-cloud bg-paper/70 text-ink"
          ].join(" ")}
        >
          {field}
        </span>
      ))}
    </div>
  );
}

export function UsageVisual() {
  const meters = [
    { label: "API requests", value: "312k / 500k", pct: 62, color: "bg-coral" },
    { label: "Posts", value: "4.1k / 10k", pct: 41, color: "bg-amber" },
    { label: "Image storage", value: "18 / 100 GB", pct: 18, color: "bg-teal" }
  ];
  return (
    <div className="space-y-3.5">
      {meters.map((meter) => (
        <div key={meter.label}>
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-semibold text-ink">{meter.label}</span>
            <span className="font-mono text-[11px] text-slate">{meter.value}</span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-cloud">
            <div className={`animate-meter h-full rounded-full ${meter.color}`} style={{ width: `${meter.pct}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}
