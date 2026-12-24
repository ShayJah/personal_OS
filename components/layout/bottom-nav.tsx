"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { MoreSheet } from "./more-sheet";
import { TAB_ITEMS, isActive } from "./nav-items";
import { NavIcon } from "./nav-icon";

export function BottomNav({
  userLabel,
  signOutAction,
}: {
  userLabel: string;
  signOutAction: () => Promise<void>;
}) {
  const pathname = usePathname();
  const inTabs = TAB_ITEMS.some((item) => isActive(pathname, item.href));

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-surface/90 backdrop-blur-md md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      {TAB_ITEMS.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "press relative flex min-h-14 flex-1 flex-col items-center justify-center gap-1 pb-1.5 pt-2 text-[10px] font-medium uppercase tracking-[0.12em] transition-colors",
              active ? "text-foreground" : "text-muted"
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "absolute top-0 h-0.5 rounded-full bg-accent transition-all duration-300",
                active ? "w-8 opacity-100" : "w-0 opacity-0"
              )}
            />
            <NavIcon icon={item.icon} className={cn("size-[22px]", active && "text-accent")} />
            {item.label}
          </Link>
        );
      })}
      <MoreSheet userLabel={userLabel} signOutAction={signOutAction} active={!inTabs} />
    </nav>
  );
}
