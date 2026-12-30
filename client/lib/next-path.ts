/** Only ever continue to a dashboard page, so `next` cannot redirect off-site. */
export function safeNextPath(next: string | null | undefined, fallback = "/dashboard") {
  return next && /^\/dashboard(?:[/?]|$)/.test(next) ? next : fallback;
}

export function readNextParam() {
  return typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("next");
}

/** Carries a pending destination over to another auth page. */
export function withNext(path: string, next: string | null | undefined) {
  const target = safeNextPath(next, "");
  return target ? `${path}?next=${encodeURIComponent(target)}` : path;
}
