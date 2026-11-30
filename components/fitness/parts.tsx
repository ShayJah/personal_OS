import { cn } from "@/lib/utils";
import type { FitnessDay } from "@/lib/fitness-types";

const WEEKDAY = new Intl.DateTimeFormat("en-US", { weekday: "narrow", timeZone: "UTC" });

/** Daily bars with an optional goal line. Pure HTML/CSS so labels stay crisp at any width. */
export function DayBars({
  days,
  pick,
  goal,
  tall = false,
  label,
}: {
  days: FitnessDay[];
  pick: (d: FitnessDay) => number | null;
  goal?: number;
  tall?: boolean;
  label: string;
}) {
  const values = days.map(pick);
  const max = Math.max(goal ?? 0, ...values.map((v) => v ?? 0), 1) * 1.08;
  const last = days.length - 1;
  return (
    <div role="img" aria-label={label}>
      <div className={cn("relative flex items-end gap-1.5 sm:gap-2", tall ? "h-40" : "h-24")}>
        {goal != null && (
          <div
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-foreground/35"
            style={{ bottom: `${(goal / max) * 100}%` }}
          />
        )}
        {values.map((v, i) => {
          const hit = goal != null && v != null && v >= goal;
          return (
            <div key={days[i].date} className="flex h-full min-w-0 flex-1 items-end">
              {v == null ? (
                <div className="h-px w-full bg-border-strong" />
              ) : (
                <div
                  className={cn(
                    "w-full rounded-t-[3px]",
                    i === last ? "bg-accent" : hit ? "bg-success" : "bg-caramel/55"
                  )}
                  style={{ height: `${Math.max(2, (v / max) * 100)}%` }}
                />
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-1.5 sm:gap-2">
        {days.map((d, i) => (
          <span
            key={d.date}
            className={cn(
              "min-w-0 flex-1 text-center font-mono text-[10px]",
              i === last ? "font-semibold text-foreground" : "text-muted-soft"
            )}
          >
            {WEEKDAY.format(new Date(`${d.date}T00:00:00Z`))}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Minimal line for a single series, with the latest point marked. No axes; the number beside it carries the value. */
export function Sparkline({ values, className }: { values: (number | null)[]; className?: string }) {
  const pts = values.map((v, i) => (v == null ? null : { v, i }));
  const real = pts.filter((p): p is { v: number; i: number } => p != null);
  if (real.length < 2) return <div className={cn("h-10", className)} />;
  const min = Math.min(...real.map((p) => p.v));
  const max = Math.max(...real.map((p) => p.v));
  const span = max - min || 1;
  const W = 120;
  const H = 40;
  const x = (i: number) => (i / (values.length - 1)) * W;
  const y = (v: number) => 5 + (1 - (v - min) / span) * (H - 10);
  const d = real.map((p, k) => `${k ? "L" : "M"}${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
  const end = real[real.length - 1];
  return (
    <div className={cn("relative h-10 w-full", className)} aria-hidden>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible">
        <path d={`${d} L${x(end.i)},${H} L${x(real[0].i)},${H} Z`} fill="var(--caramel)" opacity="0.14" />
        <path d={d} fill="none" stroke="var(--accent)" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <span
        className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent"
        style={{ left: `${(x(end.i) / W) * 100}%`, top: `${(y(end.v) / H) * 100}%` }}
      />
    </div>
  );
}

export function GoalMeter({ value, goal, className }: { value: number | null; goal: number; className?: string }) {
  const pct = value == null ? 0 : Math.min(100, (value / goal) * 100);
  return (
    <div className={cn("h-2 overflow-hidden rounded-full bg-surface-sunken", className)}>
      <div
        className={cn("h-full rounded-full", pct >= 100 ? "bg-success" : "bg-accent")}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function SyncPill({ lastSync, device }: { lastSync: string | null; device: string }) {
  let text = "Waiting for first sync";
  let live = false;
  if (lastSync) {
    const mins = Math.max(0, Math.round((Date.now() - new Date(lastSync).getTime()) / 60_000));
    live = mins < 360;
    text = mins < 2 ? "Synced just now" : mins < 60 ? `Synced ${mins} min ago` : mins < 1440 ? `Synced ${Math.round(mins / 60)} h ago` : `Synced ${Math.round(mins / 1440)} d ago`;
  }
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-border-strong bg-surface px-3 py-1.5 text-xs text-muted">
      <span className={cn("size-1.5 rounded-full", live ? "bg-success" : "bg-muted-soft")} />
      {device} · {text}
    </span>
  );
}
