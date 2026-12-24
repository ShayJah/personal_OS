"use client";

import { useLayoutEffect, useRef } from "react";

type Kind = "int" | "decimal1" | "sleep";

function fmt(v: number, kind: Kind): string {
  if (kind === "decimal1") return v.toFixed(1);
  if (kind === "sleep") return `${Math.floor(v / 60)}h ${String(Math.round(v % 60)).padStart(2, "0")}m`;
  return Math.round(v).toLocaleString("en-US");
}

/** Counts up to `value` on first paint. The server-rendered text is already the final value, so it also reads right without JS or with reduced motion. */
export function CountUp({ value, kind = "int", duration = 1000, delay = 0 }: { value: number; kind?: Kind; duration?: number; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    el.textContent = fmt(0, kind);
    const start = performance.now() + delay;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      el.textContent = fmt(value * (1 - Math.pow(1 - t, 3)), kind);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, kind, duration, delay]);

  return <span ref={ref}>{fmt(value, kind)}</span>;
}
