"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

const API = "https://api.laughingwaffle.online/api/v1";

const samples = [
  {
    id: "fetch",
    label: "fetch",
    file: "posts.js",
    code: `const res = await fetch(
  "${API}/projects/blog/posts?limit=10",
  { headers: { Authorization: \`Bearer \${process.env.LW_KEY}\` } }
);

const { data: posts } = await res.json();
// title, slug, excerpt, tags, thumbnail, authors…`
  },
  {
    id: "next",
    label: "Next.js",
    file: "app/blog/page.tsx",
    code: `export default async function Blog() {
  const res = await fetch(\`\${API}/projects/blog/posts\`, {
    headers: { Authorization: \`Bearer \${process.env.LW_KEY}\` },
    next: { revalidate: 60 }
  });
  const { data: posts } = await res.json();

  return posts.map((post) => <PostCard key={post.slug} {...post} />);
}`
  },
  {
    id: "curl",
    label: "cURL",
    file: "terminal",
    code: `curl "${API}/projects/blog/posts?tag=product" \\
  -H "Authorization: Bearer lw_live_••••••••"`
  }
] as const;

const response = `{
  "data": [
    {
      "id": "clv4x8k2p0001",
      "title": "Launch notes — December",
      "slug": "launch-notes-december",
      "excerpt": "Everything we shipped this month.",
      "category": "Product",
      "tags": ["product", "updates"],
      "thumbnail": {
        "url": "https://res.cloudinary.com/…/cover.jpg",
        "alt": "Launch cover"
      },
      "authors": [{ "name": "Ada", "profilePic": null }],
      "readTimeMinutes": 4,
      "publishedAt": "2026-12-01T09:00:00.000Z"
    }
  ],
  "pagination": { "page": 1, "limit": 10 }
}`;

/* A deliberately tiny highlighter: enough for these snippets, no dependency. */
const TOKEN =
  /(\/\/[^\n]*)|("(?:[^"\\\n]|\\.)*")(?=\s*:)|("(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`)|\b(const|let|await|async|return|export|default|function|import|from|new|true|false|null)\b|\b(\d+(?:\.\d+)?)\b|(<\/?[A-Z][A-Za-z]*|\/>)|(^curl\b|\s-H\b)/gm;

const TOKEN_CLASSES = [
  "italic text-white/35",
  "text-[#9dbcff]",
  "text-[#ffd08a]",
  "text-[#ff8f7f]",
  "text-[#5fd8c9]",
  "text-[#5fd8c9]",
  "text-[#ff8f7f]"
];

function highlight(code: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  TOKEN.lastIndex = 0;
  while ((match = TOKEN.exec(code))) {
    if (match.index > last) nodes.push(code.slice(last, match.index));
    const group = match.slice(1).findIndex((value) => value !== undefined);
    nodes.push(
      <span key={match.index} className={TOKEN_CLASSES[group]}>
        {match[0]}
      </span>
    );
    last = match.index + match[0].length;
  }
  if (last < code.length) nodes.push(code.slice(last));
  return nodes;
}

export function CodeShowcase() {
  const [active, setActive] = useState(0);
  const [copied, setCopied] = useState(false);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const baseId = useId();
  const sample = samples[active];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(sample.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard can be blocked (e.g. insecure context) — fail quietly.
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const next = (active + (event.key === "ArrowRight" ? 1 : samples.length - 1)) % samples.length;
    setActive(next);
    tabRefs.current[next]?.focus();
  };

  return (
    <div className="relative">
      <div
        aria-hidden="true"
        className="absolute -inset-px rounded-[26px] bg-[linear-gradient(140deg,rgba(255,107,90,0.55),rgba(244,183,64,0.15)_35%,rgba(91,141,239,0.1)_65%,rgba(35,184,169,0.45))] opacity-70"
      />
      <div className="relative overflow-hidden rounded-[25px] bg-[#0c0d12]">
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] px-3 py-2.5 sm:px-4">
          <div className="flex items-center gap-3">
            <div className="hidden gap-1.5 sm:flex" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
              <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
              <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
            </div>
            <div role="tablist" aria-label="Code examples" className="flex gap-1" onKeyDown={onKeyDown}>
              {samples.map((item, index) => (
                <button
                  key={item.id}
                  ref={(node) => {
                    tabRefs.current[index] = node;
                  }}
                  role="tab"
                  type="button"
                  id={`${baseId}-tab-${item.id}`}
                  aria-selected={index === active}
                  aria-controls={`${baseId}-panel`}
                  tabIndex={index === active ? 0 : -1}
                  onClick={() => setActive(index)}
                  className={[
                    "rounded-full px-3 py-1.5 font-mono text-xs font-medium transition",
                    index === active ? "bg-white/[0.09] text-white" : "text-white/45 hover:text-white/80"
                  ].join(" ")}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={copy}
            className="rounded-full border border-white/10 px-3 py-1.5 font-mono text-[11px] font-medium text-white/60 transition hover:border-white/25 hover:text-white"
          >
            {copied ? "Copied ✓" : "Copy"}
          </button>
        </div>

        <div
          role="tabpanel"
          id={`${baseId}-panel`}
          aria-labelledby={`${baseId}-tab-${sample.id}`}
          className="relative"
        >
          <p className="px-5 pt-4 font-mono text-[11px] uppercase tracking-[0.18em] text-white/30">{sample.file}</p>
          <pre className="overflow-x-auto px-5 pb-5 pt-3 font-mono text-[12.5px] leading-6 text-white/80 sm:text-[13px]">
            <code key={sample.id} className="animate-code-in block">
              {highlight(sample.code)}
            </code>
          </pre>
        </div>

        <div className="border-t border-white/[0.07] bg-white/[0.015]">
          <div className="flex items-center gap-2.5 px-5 pt-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#5fd8c9]">
              <span className="h-1.5 w-1.5 rounded-full bg-teal shadow-[0_0_8px_#23b8a9]" />
              200 OK
            </span>
            <span className="font-mono text-[11px] text-white/35">application/json</span>
          </div>
          <pre className="max-h-[300px] overflow-auto px-5 pb-5 pt-3 font-mono text-[12px] leading-[1.7] text-white/70">
            <code>{highlight(response)}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
