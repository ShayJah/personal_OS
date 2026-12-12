"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { isActive, locate } from "./nav-items";
import { NavIcon } from "./nav-icon";

/**
 * The trail at the top of every page: where you are (Home › Work › Tasks) and the other pages in
 * the same area, one tap away. Home is the map, so it shows no trail.
 */
export function PageTrail() {
  const pathname = usePathname();
  const here = locate(pathname);
  const rowRef = useRef<HTMLUListElement>(null);

  // Keep the current page's pill in view along the row on a phone, without moving the page itself.
  useEffect(() => {
    const row = rowRef.current;
    const on = row?.querySelector<HTMLElement>("[aria-current='page']");
    if (row && on && row.scrollWidth > row.clientWidth) row.scrollTo({ left: Math.max(0, on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2) });
  }, [pathname]);

  if (!here || here.item.href === "/dashboard") return null;
  const { group, item } = here;
  const deeper = pathname !== item.href;

  return (
    <nav aria-label="Where you are" className="mx-auto mb-6 w-full max-w-6xl">
      <ol className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
        <li>
          <Link href="/dashboard" className="press inline-flex min-h-8 items-center gap-1.5 rounded-full px-2 transition-colors hover:bg-foreground/5 hover:text-foreground">
            <NavIcon icon="home" className="size-3.5" />
            Home
          </Link>
        </li>
        <Chevron />
        <li>
          <Link href={`/dashboard#${group.label.toLowerCase()}`} className="press inline-flex min-h-8 items-center rounded-full px-2 transition-colors hover:bg-foreground/5 hover:text-foreground">
            {group.label}
          </Link>
        </li>
        <Chevron />
        <li>
          {deeper ? (
            <Link href={item.href} className="press inline-flex min-h-8 items-center rounded-full px-2 transition-colors hover:bg-foreground/5 hover:text-foreground">
              {item.label}
            </Link>
          ) : (
            <span aria-current="page" className="inline-flex min-h-8 items-center px-2 font-medium text-foreground">
              {item.label}
            </span>
          )}
        </li>
      </ol>

      {group.items.length > 1 && (
        <ul ref={rowRef} className="no-scrollbar relative -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
          {group.items.map((sibling) => {
            const on = isActive(pathname, sibling.href);
            return (
              <li key={sibling.href} className="shrink-0">
                <Link
                  href={sibling.href}
                  aria-current={on ? "page" : undefined}
                  title={sibling.blurb}
                  className={cn(
                    "press flex min-h-9 items-center gap-2 rounded-full border px-3.5 text-[13px] transition-colors",
                    on
                      ? "border-caramel/50 bg-accent-soft/60 font-medium text-foreground"
                      : "border-border bg-surface/70 text-muted hover:border-border-strong hover:text-foreground"
                  )}
                >
                  <NavIcon icon={sibling.icon} className={cn("size-4", on ? "text-accent" : "text-muted-soft")} />
                  {sibling.label}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </nav>
  );
}

function Chevron() {
  return (
    <li aria-hidden="true" className="text-muted-soft">
      <svg viewBox="0 0 16 16" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <path d="M6 3.5 10.5 8 6 12.5" />
      </svg>
    </li>
  );
}
