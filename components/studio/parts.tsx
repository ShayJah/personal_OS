"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { STUDIO_TZ } from "@/lib/studio/catalog";
import type { Client, Piece, StudioEvent } from "@/lib/studio/types";

/* ------------------------------------------------------------------ time */

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-CA", { timeZone: STUDIO_TZ, ...opts });
const dayFmt = fmt({ weekday: "short", month: "short", day: "numeric" });
const weekdayFmt = fmt({ weekday: "long" });
const timeFmt = fmt({ hour: "numeric", minute: "2-digit" });
const keyFmt = fmt({ year: "numeric", month: "2-digit", day: "2-digit" });

export const dayKey = (iso: string) => keyFmt.format(new Date(iso));

/** "7 AM" rather than "7:00 a.m.", the way a person says it. */
export function clock(iso: string) {
  return timeFmt
    .format(new Date(iso))
    .replace(":00", "")
    .replace(/\s?a\.m\./i, " AM")
    .replace(/\s?p\.m\./i, " PM");
}

/** Today, Tomorrow, a weekday this week, or a date further out. */
export function dayName(iso: string, now: Date) {
  const diff = Math.round((Date.parse(dayKey(iso)) - Date.parse(dayKey(now.toISOString()))) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff > 1 && diff < 7) return weekdayFmt.format(new Date(iso));
  return dayFmt.format(new Date(iso)).replace(".", "");
}

export const when = (iso: string, now: Date) => `${dayName(iso, now)}, ${clock(iso)}`;

export function ago(iso: string, now: Date) {
  const mins = Math.max(0, Math.round((now.getTime() - Date.parse(iso)) / 60_000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

export const megabytes = (bytes: number) =>
  bytes >= 1_000_000_000 ? `${(bytes / 1_000_000_000).toFixed(1)} GB` : `${Math.max(1, Math.round(bytes / 1_000_000))} MB`;

/* ------------------------------------------------------------------ pieces */

export const sampleSrc = (n: number) => `/studio/samples/sample-${n + 1}`;

/**
 * A 9:16 cover for a piece: the hook set large in the client's own colours, or the sample's first frame.
 * Carousels show a stack edge so the two kinds read apart at a glance.
 */
export function Thumb({ piece, client, size = "sm", className }: { piece: Piece; client?: Client; size?: "xs" | "sm" | "md"; className?: string }) {
  const bg = client?.color ?? "var(--foreground)";
  const ink = client?.ink ?? "var(--background)";
  const dims = size === "xs" ? "w-8" : size === "sm" ? "w-11" : "w-20";
  return (
    <div className={cn("relative shrink-0", dims, className)} aria-hidden>
      {piece.kind === "carousel" && (
        <div className="absolute inset-0 translate-x-[3px] -translate-y-[3px] rounded-[6px] opacity-40" style={{ background: bg }} />
      )}
      <div
        className="relative flex aspect-[9/16] flex-col justify-end overflow-hidden rounded-[6px] p-[10%]"
        style={{ background: bg, color: ink }}
      >
        {piece.sample !== undefined ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`${sampleSrc(piece.sample)}.jpg`} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
        ) : (
          <span
            className={cn(
              "line-clamp-4 font-serif font-extrabold uppercase leading-[0.9]",
              size === "md" ? "text-[13px]" : "text-[6px]",
            )}
          >
            {piece.title}
          </span>
        )}
        {piece.kind === "video" && piece.sample === undefined && (
          <svg viewBox="0 0 10 10" className={cn("absolute right-[12%] top-[10%]", size === "md" ? "h-2.5 w-2.5" : "h-1.5 w-1.5")}>
            <path d="M2 1.5v7l6-3.5Z" fill="currentColor" />
          </svg>
        )}
      </div>
    </div>
  );
}

const TONE = {
  work: "bg-info",
  you: "bg-caramel",
  set: "bg-success",
  done: "bg-muted-soft",
  late: "bg-danger",
} as const;

/** A status as a dot and a word: quieter than a coloured tag on every row. */
export function Status({ label, tone, className }: { label: string; tone: keyof typeof TONE; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium text-muted", className)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", TONE[tone])} />
      {label}
    </span>
  );
}

/* ------------------------------------------------------------------ overlays */

/** A panel that rises from the bottom on a phone and sits centred on a wide screen. Escape and the backdrop close it. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    ref.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Close" className="studio-fade absolute inset-0 bg-night/40" onClick={onClose} />
      <div
        ref={ref}
        tabIndex={-1}
        className="studio-rise relative max-h-[88dvh] w-full overflow-y-auto rounded-t-3xl bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] outline-none sm:max-w-lg sm:rounded-3xl"
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border-strong sm:hidden" />
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-2xl">{title}</h2>
          <button onClick={onClose} className="-mr-1 -mt-1 grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-foreground/5" aria-label="Close">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Toasts({ toasts, onDismiss }: { toasts: StudioEvent[]; onDismiss: (id: string) => void }) {
  if (toasts.length === 0) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-3" aria-live="polite">
      {toasts.map((t) => (
        <button
          key={t.id}
          onClick={() => onDismiss(t.id)}
          className="studio-drop pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl bg-night px-4 py-3 text-left text-oat-on-night shadow-lg"
        >
          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-caramel" />
          <span className="min-w-0">
            <span className="block text-sm font-semibold">{t.title}</span>
            {t.body && <span className="mt-0.5 block truncate text-xs text-oat-on-night/70">{t.body}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}

export function BellButton({ count, onClick, className }: { count: number; onClick: () => void; className?: string }) {
  return (
    <button
      onClick={onClick}
      aria-label={count ? `Alerts, ${count} new` : "Alerts"}
      className={cn("relative grid h-11 w-11 place-items-center rounded-full border border-border-strong bg-surface text-foreground transition hover:bg-foreground/5", className)}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2h-15Z" />
        <path d="M10 20.5a2 2 0 0 0 4 0" />
      </svg>
      {count > 0 && (
        <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 font-mono text-[10px] font-semibold text-surface">
          {count}
        </span>
      )}
    </button>
  );
}

export function EventList({ events, now, empty }: { events: StudioEvent[]; now: Date; empty: string }) {
  if (events.length === 0) return <p className="py-6 text-center text-sm text-muted">{empty}</p>;
  return (
    <ul className="divide-y divide-border">
      {events.map((e) => (
        <li key={e.id} className="flex gap-3 py-3">
          <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", e.read ? "bg-border-strong" : "bg-caramel")} />
          <div className="min-w-0 flex-1">
            <p className={cn("text-sm", e.read ? "text-muted" : "font-semibold")}>{e.title}</p>
            {e.body && <p className="mt-0.5 text-sm text-muted">{e.body}</p>}
            <p className="mt-1 text-xs text-muted-soft">{ago(e.at, now)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
