"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LogoMark } from "@/components/brand/logo-mark";
import { NAV_GROUPS, isActive } from "./nav-items";
import { NavIcon } from "./nav-icon";

export function SidebarNav({
  userLabel,
  signOutAction,
}: {
  userLabel: string;
  signOutAction: () => Promise<void>;
}) {
  const pathname = usePathname();

  return (
    <aside
      className="hidden w-60 shrink-0 flex-col border-r border-border bg-surface/60 px-6 pb-6 pt-8 md:sticky md:top-0 md:flex md:h-dvh"
      style={{ paddingTop: "max(2rem, env(safe-area-inset-top))" }}
    >
      <Link href="/dashboard" className="flex items-center gap-3">
        <LogoMark className="size-9 shrink-0" />
        <span>
          <span className="block font-serif text-3xl font-extrabold uppercase leading-none tracking-wide">Amahoro</span>
          <span className="eyebrow mt-1 block">operations</span>
        </span>
      </Link>

      <nav aria-label="Primary" className="no-scrollbar mt-8 flex flex-1 flex-col gap-4 overflow-y-auto">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} role="group" aria-label={group.label} className="flex flex-col gap-0.5">
            <p className="eyebrow px-3 pb-1" title={group.hint}>
              {group.label}
            </p>
            {group.items.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "press group flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                    active
                      ? "bg-accent-soft font-medium text-foreground"
                      : "text-muted hover:bg-foreground/5 hover:text-foreground"
                  )}
                >
                  <NavIcon
                    icon={item.icon}
                    className={cn("size-[18px] transition", active ? "text-accent" : "text-muted-soft group-hover:text-foreground")}
                  />
                  {item.label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="mt-auto space-y-0.5 border-t border-border pt-4">
        <Link
          href="/settings"
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted hover:bg-foreground/5 hover:text-foreground"
        >
          <NavIcon icon="settings" className="size-[18px] text-muted-soft" />
          <span className="truncate">{userLabel}</span>
        </Link>
        <form action={signOutAction}>
          <button
            type="submit"
            className="w-full rounded-lg px-3 py-2 text-left text-sm text-muted hover:bg-foreground/5 hover:text-foreground"
          >
            Sign out
          </button>
        </form>
      </div>
    </aside>
  );
}
