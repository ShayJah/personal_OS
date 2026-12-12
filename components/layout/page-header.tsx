import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The top of every page, so they all read the same way: a small label, the page's name,
 * one line on where things stand, and the page's own actions on the right.
 */
export function PageHeader({
  eyebrow,
  title,
  summary,
  actions,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  summary?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-4", className)}>
      <div className="min-w-0 max-w-2xl">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="mt-1 font-serif text-4xl leading-[1.02] sm:text-5xl">{title}</h1>
        {summary && <p className="mt-3 text-[15px] leading-relaxed text-muted sm:text-base">{summary}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/** A quiet number with its label, for the row of counts under a page header. Links when it has somewhere to go. */
export function Stat({
  label,
  value,
  sub,
  href,
  alert = false,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  href?: string;
  alert?: boolean;
}) {
  const body = (
    <>
      <span className="block text-xs text-muted">{label}</span>
      <span className={cn("mt-1 block font-mono text-3xl font-medium tabular-nums leading-none", alert && "text-accent")}>{value}</span>
      {sub && <span className="mt-1.5 block truncate text-xs text-muted-soft">{sub}</span>}
    </>
  );
  const base = "block rounded-2xl border border-border bg-surface px-4 py-3.5";
  // A link to a view on the same page (#schedule) stays a plain anchor so the page's tabs hear it.
  if (href?.startsWith("#")) {
    return (
      <a href={href} className={cn(base, "press lift transition-colors hover:border-border-strong")}>
        {body}
      </a>
    );
  }
  return href ? (
    <Link href={href} className={cn(base, "press lift transition-colors hover:border-border-strong")}>
      {body}
    </Link>
  ) : (
    <div className={base}>{body}</div>
  );
}
