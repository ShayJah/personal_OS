"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export interface SectionTab {
  id: string;
  label: string;
  /** A small count beside the label, when something there needs you. */
  badge?: number;
}

/**
 * A sticky row of tabs. Each tab shows its own section as a view of its own, with a quick fade and rise,
 * instead of scrolling down the page. The sections are the page's elements with `data-tab-panel` and a matching id;
 * the server marks the first one `data-active`, so the page never flashes every section before this loads.
 * A link to #id anywhere on the page opens that tab too.
 */
export function SectionTabs({ tabs }: { tabs: SectionTab[] }) {
  const [active, setActive] = useState(tabs[0]?.id);
  const navRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);

  const show = useCallback(
    (id: string, updateHash: boolean) => {
      if (!tabs.some((t) => t.id === id)) return false;
      for (const t of tabs) document.getElementById(t.id)?.toggleAttribute("data-active", t.id === id);
      setActive(id);
      if (updateHash) history.replaceState(null, "", `#${id}`);
      // Keep the tab bar where it is: if it is stuck to the top, start the new view right under it.
      const nav = navRef.current;
      const panel = document.getElementById(id);
      if (nav && panel && nav.getBoundingClientRect().top <= 1) {
        window.scrollTo({ top: window.scrollY + panel.getBoundingClientRect().top - nav.offsetHeight - 8, behavior: "instant" });
      }
      return true;
    },
    [tabs]
  );

  // Open the tab the address points at, and follow #links on the page (the hero's stat tiles use them).
  useEffect(() => {
    const fromHash = () => show(decodeURIComponent(location.hash.slice(1)), false);
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [show]);

  // The dark pill slides to the tab you picked.
  useLayoutEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-tab="${active}"]`);
    if (!el) return;
    setPill({ x: el.offsetLeft, w: el.offsetWidth });
    el.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active]);

  return (
    <nav
      ref={navRef}
      aria-label="Sections of this page"
      className="sticky top-0 z-30 -mx-4 mb-4 border-b border-border/70 bg-background/85 px-4 backdrop-blur-md md:-mx-10 md:px-10"
      style={{ paddingTop: "env(safe-area-inset-top)" }}
    >
      <ul ref={listRef} role="tablist" className="no-scrollbar relative mx-auto flex max-w-6xl gap-1 overflow-x-auto py-2">
        {pill && (
          <li
            aria-hidden
            className="pointer-events-none absolute top-2 h-9 rounded-full bg-foreground transition-[transform,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            style={{ transform: `translateX(${pill.x}px)`, width: pill.w }}
          />
        )}
        {tabs.map((tab) => {
          const on = tab.id === active;
          return (
            <li key={tab.id} className="relative shrink-0" role="presentation">
              <a
                href={`#${tab.id}`}
                data-tab={tab.id}
                role="tab"
                aria-selected={on}
                aria-controls={tab.id}
                onClick={(e) => {
                  if (show(tab.id, true)) e.preventDefault();
                }}
                className={cn(
                  "flex min-h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] transition-colors duration-200",
                  on ? "text-background" : "text-muted hover:text-foreground",
                  !pill && on && "bg-foreground"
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
