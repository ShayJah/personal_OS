"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface View {
  id: string;
  label: string;
  /** A small count beside the label, when something there needs you. */
  badge?: number;
  content: ReactNode;
}

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Tabs that switch a page between its views like small pages: one view at a time, a sliding pill
 * under the active tab and a short fade as the view changes. The open view is kept in the address
 * (#focus), so a link or the back button lands on the right one. Arrow keys move between tabs.
 */
export function ViewTabs({ views, label, className }: { views: View[]; label: string; className?: string }) {
  const [active, setActive] = useState(views[0]?.id);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const listRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);

  const barRef = useRef<HTMLDivElement>(null);
  const ids = views.map((v) => v.id).join(" ");

  // Open the view named in the address, and follow it when it changes. When a link on the page
  // (a count in the header, say) picks a view, bring the tabs into sight so the change is seen.
  useEffect(() => {
    const known = new Set(ids.split(" "));
    const fromHash = (follow: boolean) => {
      const id = window.location.hash.slice(1);
      if (!known.has(id)) return;
      setActive(id);
      if (follow && barRef.current && barRef.current.getBoundingClientRect().top > window.innerHeight * 0.6) {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        barRef.current.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
      }
    };
    fromHash(false);
    const onHash = () => fromHash(true);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [ids]);

  const measure = useCallback(() => {
    const el = active ? tabRefs.current[active] : null;
    if (el) setPill({ left: el.offsetLeft, width: el.offsetWidth });
  }, [active]);

  useIsoLayoutEffect(() => {
    measure();
    // Keep the active tab in view along the row on a phone, without moving the page itself.
    const el = active ? tabRefs.current[active] : null;
    const list = listRef.current;
    if (el && list && list.scrollWidth > list.clientWidth) {
      const left = el.offsetLeft - (list.clientWidth - el.offsetWidth) / 2;
      list.scrollTo({ left: Math.max(0, left) });
    }
  }, [measure, active]);

  useEffect(() => {
    if (!listRef.current) return;
    const ro = new ResizeObserver(measure);
    ro.observe(listRef.current);
    return () => ro.disconnect();
  }, [measure]);

  const open = (id: string) => {
    setActive(id);
    history.replaceState(null, "", `#${id}`);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = views.findIndex((v) => v.id === active);
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = views[(i + step + views.length) % views.length];
    open(next.id);
    tabRefs.current[next.id]?.focus();
  };

  return (
    <div className={className}>
      <div ref={barRef} className="sticky top-0 z-30 -mx-4 bg-background/90 px-4 py-2 backdrop-blur-md md:-mx-10 md:px-10" style={{ paddingTop: "max(0.5rem, env(safe-area-inset-top))" }}>
        <div
          ref={listRef}
          role="tablist"
          aria-label={label}
          onKeyDown={onKeyDown}
          className="no-scrollbar relative flex w-full gap-0.5 overflow-x-auto rounded-full border border-border bg-surface-sunken/50 p-1 sm:w-max"
        >
          {pill && (
            <span
              aria-hidden="true"
              className="tab-pill absolute bottom-1 top-1 rounded-full border border-border bg-surface shadow-[0_1px_3px_rgba(59,36,24,0.10)]"
              style={{ left: pill.left, width: pill.width }}
            />
          )}
          {views.map((view) => {
            const on = view.id === active;
            return (
              <button
                key={view.id}
                ref={(el) => {
                  tabRefs.current[view.id] = el;
                }}
                type="button"
                role="tab"
                id={`tab-${view.id}`}
                aria-selected={on}
                aria-controls={`view-${view.id}`}
                tabIndex={on ? 0 : -1}
                onClick={() => open(view.id)}
                className={cn(
                  "press relative z-10 flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm transition-colors",
                  on ? "font-medium text-foreground" : "text-muted hover:text-foreground"
                )}
              >
                {view.label}
                {view.badge ? (
                  <span className="min-w-[1.1rem] rounded-full bg-accent-soft px-1.5 text-center font-mono text-[10px] leading-[1.1rem] text-accent">
                    {view.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {views.map((view) => (
        <div
          key={view.id}
          role="tabpanel"
          id={`view-${view.id}`}
          aria-labelledby={`tab-${view.id}`}
          hidden={view.id !== active}
          className="view-in mt-4"
        >
          {view.content}
        </div>
      ))}
    </div>
  );
}
