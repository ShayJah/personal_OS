"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NAV_GROUPS, TAB_ITEMS, isActive } from "./nav-items";
import { NavIcon } from "./nav-icon";

const TAB_HREFS = new Set(TAB_ITEMS.map((item) => item.href));
const GROUPS = NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => !TAB_HREFS.has(i.href)) })).filter((g) => g.items.length > 0);

export function MoreSheet({
  userLabel,
  signOutAction,
  active = false,
}: {
  userLabel: string;
  signOutAction: () => Promise<void>;
  active?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-controls="more-sheet"
        className={cn(
          "relative flex min-h-14 flex-1 flex-col items-center justify-center gap-1 pb-1.5 pt-2 text-[10px] font-medium uppercase tracking-[0.12em]",
          active ? "text-foreground" : "text-muted"
        )}
      >
        <span aria-hidden="true" className={cn("absolute top-0 h-0.5 w-8 rounded-full bg-accent", active ? "opacity-100" : "opacity-0")} />
        <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("size-[22px]", active && "text-accent")} fill="currentColor">
          <circle cx="6" cy="6" r="2" />
          <circle cx="18" cy="6" r="2" />
          <circle cx="6" cy="18" r="2" />
          <circle cx="18" cy="18" r="2" />
        </svg>
        More
      </button>

      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
            className="fx-fade absolute inset-0 bg-foreground/30 backdrop-blur-[2px]"
          />
          <div
            id="more-sheet"
            role="dialog"
            aria-label="More navigation"
            className="sheet-up absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-3xl border-t border-border bg-surface px-4 pt-3"
            style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
          >
            <div aria-hidden="true" className="mx-auto mb-4 h-1 w-10 rounded-full bg-foreground/15" />
            {GROUPS.map((group) => (
              <section key={group.label} aria-label={group.label} className="mb-4">
                <p className="px-1 pb-2">
                  <span className="eyebrow">{group.label}</span>
                  <span className="ml-2 text-xs text-muted">{group.hint}</span>
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {group.items.map((item) => {
                    const current = isActive(pathname, item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setOpen(false)}
                        aria-current={current ? "page" : undefined}
                        className={cn(
                          "press flex aspect-square flex-col items-center justify-center gap-1.5 rounded-2xl border text-[11px] transition-colors",
                          current ? "border-accent/40 bg-accent-soft text-foreground" : "border-border bg-background/60 text-foreground"
                        )}
                      >
                        <NavIcon icon={item.icon} className="size-6 text-accent" />
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              </section>
            ))}
            <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
              <Link
                href="/settings"
                onClick={() => setOpen(false)}
                className="flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-2 text-sm text-muted"
              >
                <NavIcon icon="settings" className="size-[18px]" />
                <span className="truncate">{userLabel}</span>
              </Link>
              <form action={signOutAction}>
                <button type="submit" className="flex min-h-11 items-center rounded-lg px-3 text-sm text-muted">
                  Sign out
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
