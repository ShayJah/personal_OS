"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export interface SectionTab {
  id: string;
  label: string;
  /** A small count beside the label, when something there needs you. */
  badge?: number;
}

/** A sticky row of tabs that jumps between the sections of a page and lights up the one you're reading. */
export function SectionTabs({ tabs }: { tabs: SectionTab[] }) {
  const [active, setActive] = useState(tabs[0]?.id);

  useEffect(() => {
    const els = tabs.map((t) => document.getElementById(t.id)).filter((el): el is HTMLElement => el != null);
    if (els.length === 0) return;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-25% 0px -60% 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [tabs]);

  return (
    <nav
      aria-label="Sections of this page"
      className="sticky top-0 z-30 -mx-4 mb-4 border-b border-border/70 bg-background/85 px-4 backdrop-blur-md md:-mx-10 md:px-10"
      style={{ paddingTop: "env(safe-area-inset-top)" }}
    >
      <ul className="no-scrollbar mx-auto flex max-w-6xl gap-1 overflow-x-auto py-2">
        {tabs.map((tab) => {
          const on = tab.id === active;
          return (
            <li key={tab.id} className="shrink-0">
              <a
                href={`#${tab.id}`}
                onClick={(e) => {
                  const el = document.getElementById(tab.id);
                  if (!el) return;
                  e.preventDefault();
                  setActive(tab.id);
                  const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                  el.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
                  history.replaceState(null, "", `#${tab.id}`);
                }}
                aria-current={on ? "true" : undefined}
                className={cn(
                  "flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] transition",
                  on ? "bg-night text-[color:var(--oat-on-night)]" : "text-muted hover:bg-foreground/5 hover:text-foreground"
                )}
              >
                {tab.label}
                {tab.badge ? (
                  <span
                    className={cn(
                      "min-w-4 rounded-full px-1 text-center font-mono text-[10px] leading-4",
                      on ? "bg-caramel text-night" : "bg-warning-soft text-warning"
                    )}
                  >
                    {tab.badge}
                  </span>
                ) : null}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
