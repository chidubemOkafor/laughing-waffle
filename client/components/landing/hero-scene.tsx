"use client";

import { useEffect, useRef, useState } from "react";
import type { WaffleScene } from "./waffle-scene";

type HeroSceneProps = {
  /** id of the element the waffle should be centred on and sized to. */
  anchorId: string;
  className?: string;
};

/**
 * Mounts the three.js waffle behind the hero. three.js is loaded lazily after
 * hydration, so the hero copy paints immediately; if WebGL is unavailable the
 * CSS backdrop simply stays on its own.
 */
export function HeroScene({ anchorId, className = "" }: HeroSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const host = container.closest<HTMLElement>("[data-hero]") ?? container.parentElement ?? container;
    const anchor = document.getElementById(anchorId);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let scene: WaffleScene | null = null;
    let disposed = false;
    let inView = true;
    const cleanups: Array<() => void> = [];

    import("./waffle-scene")
      .then(({ createWaffleScene }) => {
        if (disposed) return;

        try {
          scene = createWaffleScene(container, { anchor, reducedMotion, onReady: () => setReady(true) });
        } catch {
          return;
        }

        const current = scene;
        const sync = () => current.setActive(inView && document.visibilityState === "visible");

        const observer = new IntersectionObserver(([entry]) => {
          inView = entry.isIntersecting;
          sync();
        });
        observer.observe(host);

        const onPointerMove = (event: PointerEvent) => {
          if (event.pointerType === "touch") return;
          current.setPointer(event.clientX, event.clientY);
        };
        const onPointerLeave = () => current.clearPointer();
        const onPointerDown = (event: PointerEvent) => {
          const target = event.target as Element | null;
          if (target?.closest("a, button, input, textarea, select, [data-no-ripple]")) return;
          current.ripple(event.clientX, event.clientY);
        };
        const onResize = () => current.relayout();

        host.addEventListener("pointermove", onPointerMove);
        host.addEventListener("pointerleave", onPointerLeave);
        host.addEventListener("pointerdown", onPointerDown);
        document.addEventListener("visibilitychange", sync);
        window.addEventListener("resize", onResize);
        // Web fonts can reflow the copy and move the anchor.
        document.fonts?.ready.then(() => !disposed && current.relayout()).catch(() => {});
        sync();

        cleanups.push(() => {
          observer.disconnect();
          host.removeEventListener("pointermove", onPointerMove);
          host.removeEventListener("pointerleave", onPointerLeave);
          host.removeEventListener("pointerdown", onPointerDown);
          document.removeEventListener("visibilitychange", sync);
          window.removeEventListener("resize", onResize);
        });
      })
      .catch(() => {
        // Chunk failed to load — keep the static backdrop.
      });

    return () => {
      disposed = true;
      cleanups.forEach((cleanup) => cleanup());
      scene?.dispose();
    };
  }, [anchorId]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 transition-opacity duration-[1600ms] ease-out ${
        ready ? "opacity-100" : "opacity-0"
      } ${className}`}
    />
  );
}
