import { cn } from "@/lib/utils";
import { formatClock, formatSleep, type FitnessDay, type SleepDetail, type SleepStage } from "@/lib/fitness-types";
import type { Baseline } from "@/lib/fitness-insights";

/** Stage colours come from the app palette so they follow the brand. */
export const STAGE_FILL: Record<SleepStage, string> = {
  deep: "var(--foreground)",
  rem: "var(--violet)",
  light: "var(--caramel)",
  awake: "var(--danger)",
};
export const STAGE_LABEL: Record<SleepStage, string> = { deep: "Deep", rem: "REM", light: "Light", awake: "Awake" };
const STAGE_ORDER: SleepStage[] = ["deep", "rem", "light", "awake"];

const WEEKDAY = new Intl.DateTimeFormat("en-US", { weekday: "narrow", timeZone: "UTC" });

/* ---------- sleep ---------- */

/** One floating bar per night from bedtime to wake time, so regularity is visible at a glance. */
export function SleepWindows({ days, goalMin }: { days: FitnessDay[]; goalMin: number }) {
  const nights = days.filter((d) => d.sleep);
  if (nights.length < 2) return null;
  const beds = nights.map((d) => d.sleep!.bedMin);
  const wakes = nights.map((d) => d.sleep!.wakeMin);
  const lo = Math.floor((Math.min(...beds) - 20) / 60) * 60;
  const hi = Math.ceil((Math.max(...wakes) + 20) / 60) * 60;
  const span = hi - lo;
  const pct = (v: number) => `${((v - lo) / span) * 100}%`;
  const avgBed = beds.reduce((a, b) => a + b, 0) / beds.length;
  const avgWake = wakes.reduce((a, b) => a + b, 0) / wakes.length;
  const ticks: number[] = [];
  for (let t = lo; t <= hi; t += 120) ticks.push(t);
  const last = days.length - 1;

  return (
    <div role="img" aria-label={`Bedtime and wake time for each of the last ${days.length} nights`}>
      <div className="flex gap-2">
        <div className="relative h-56 w-12 shrink-0">
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2 font-mono text-[10px] text-muted-soft" style={{ top: pct(t) }}>
              {formatClock(t).replace(":00 ", " ")}
            </span>
          ))}
        </div>
        <div className="relative h-56 min-w-0 flex-1">
          {ticks.map((t) => (
            <div key={t} className="absolute inset-x-0 border-t border-border" style={{ top: pct(t) }} />
          ))}
          <div
            className="absolute inset-x-0 rounded-md bg-accent-soft/70"
            style={{ top: pct(avgBed), height: `${((avgWake - avgBed) / span) * 100}%` }}
          />
          <div className="absolute inset-0 flex gap-1">
            {days.map((d, i) => (
              <div key={d.date} className="relative min-w-0 flex-1">
                {d.sleep && (
                  <div
                    className={cn(
                      "fx-grow-y absolute inset-x-[12%] rounded-full",
                      i === last ? "bg-accent" : (d.sleepMin ?? 0) >= goalMin ? "bg-success" : "bg-foreground/35"
                    )}
                    style={{
                      top: pct(d.sleep.bedMin),
                      height: `${((d.sleep.wakeMin - d.sleep.bedMin) / span) * 100}%`,
                      "--d": 200 + i * 55,
                    } as React.CSSProperties}
                    title={`${formatClock(d.sleep.bedMin)} to ${formatClock(d.sleep.wakeMin)}, ${formatSleep(d.sleepMin)}`}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-1.5 flex gap-2">
        <div className="w-12 shrink-0" />
        <div className="flex min-w-0 flex-1 gap-1">
          {days.map((d, i) => (
            <span key={d.date} className={cn("min-w-0 flex-1 text-center font-mono text-[10px]", i === last ? "font-semibold text-foreground" : "text-muted-soft")}>
              {WEEKDAY.format(new Date(`${d.date}T00:00:00Z`))}
            </span>
          ))}
        </div>
      </div>
      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-soft">
        <Legend color="bg-success" text="met your goal" />
        <Legend color="bg-foreground/35" text="short" />
        <Legend color="bg-accent-soft" text="your usual window" />
      </p>
    </div>
  );
}

function Legend({ color, text }: { color: string; text: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("size-2 rounded-full", color)} />
      {text}
    </span>
  );
}

/** One stacked bar of last night's stages. */
export function StageBar({ sleep, className }: { sleep: SleepDetail; className?: string }) {
  const parts = STAGE_ORDER.map((s) => ({
    s,
    min: s === "deep" ? sleep.deepMin : s === "rem" ? sleep.remMin : s === "light" ? sleep.lightMin : sleep.awakeMin,
  }));
  const total = parts.reduce((a, p) => a + p.min, 0) || 1;
  return (
    <div className={cn("flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full", className)} aria-hidden>
      {parts.map((p, i) => (
        <span key={p.s} style={{ width: `${(p.min / total) * 100}%`, background: STAGE_FILL[p.s], "--d": 250 + i * 140 } as React.CSSProperties} className="fx-grow-x h-full first:rounded-l-full last:rounded-r-full" />
      ))}
    </div>
  );
}

/** Stage-by-stage timeline of the night: deep at the bottom, awake at the top. */
export function Hypnogram({ segments }: { segments: [SleepStage, number][] }) {
  const total = segments.reduce((a, [, m]) => a + m, 0);
  const lanes: SleepStage[] = ["awake", "rem", "light", "deep"];
  const starts = segments.reduce<number[]>((acc, _seg, i) => [...acc, i === 0 ? 0 : acc[i - 1] + segments[i - 1][1]], []);
  return (
    <div className="flex gap-2" role="img" aria-label="Sleep stages across last night">
      <div className="flex h-24 w-10 shrink-0 flex-col justify-between py-0.5 text-right font-mono text-[10px] text-muted-soft">
        {lanes.map((l) => (
          <span key={l} className="leading-none">{STAGE_LABEL[l]}</span>
        ))}
      </div>
      <svg viewBox={`0 0 ${total} 4`} preserveAspectRatio="none" className="fx-wipe h-24 min-w-0 flex-1" style={{ "--d": 500 } as React.CSSProperties}>
        {lanes.map((_, i) => (
          <line key={i} x1="0" x2={total} y1={i + 0.5} y2={i + 0.5} stroke="var(--border-strong)" strokeWidth="0.02" vectorEffect="non-scaling-stroke" />
        ))}
        {segments.map(([stage, min], i) => (
          <rect key={i} x={starts[i]} y={lanes.indexOf(stage) + 0.12} width={min} height="0.76" fill={STAGE_FILL[stage]} />
        ))}
      </svg>
    </div>
  );
}

export function StageLegend({ sleep }: { sleep: SleepDetail }) {
  const items: [SleepStage, number][] = [
    ["deep", sleep.deepMin],
    ["rem", sleep.remMin],
    ["light", sleep.lightMin],
    ["awake", sleep.awakeMin],
  ];
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1.5">
      {items.map(([s, m]) => (
        <li key={s} className="flex items-center gap-1.5 text-xs text-muted">
          <span className="size-2 rounded-full" style={{ background: STAGE_FILL[s] }} />
          {STAGE_LABEL[s]}
          <span className="font-mono text-foreground">{formatSleep(m)}</span>
        </li>
      ))}
    </ul>
  );
}

/* ---------- baselines ---------- */

/** Where today sits against your own recent norm: the shaded band is one standard deviation either side. */
export function BaselineStrip({
  label,
  unit,
  b,
  lowerIsBetter = false,
}: {
  label: string;
  unit: string;
  b: Baseline;
  lowerIsBetter?: boolean;
}) {
  const lo = b.mean - 2.5 * b.sd;
  const span = 5 * b.sd;
  const pos = Math.min(98, Math.max(2, ((b.value - lo) / span) * 100));
  const good = lowerIsBetter ? b.z <= -0.5 : b.z >= 0.5;
  const bad = lowerIsBetter ? b.z >= 0.75 : b.z <= -0.75;
  const word = Math.abs(b.z) < 0.5 ? "in your usual range" : `${Math.abs(b.z).toFixed(1)} SD ${b.z > 0 ? "above" : "below"} your norm`;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xs text-muted">{label}</span>
        <span className="font-mono text-sm tabular-nums">
          {Math.round(b.value)} <span className="text-xs text-muted">{unit}</span>
        </span>
      </div>
      <div className="relative mt-2 h-2 rounded-full bg-surface-sunken">
        <div className="absolute inset-y-0 rounded-full bg-success-soft" style={{ left: "30%", width: "40%" }} />
        <div
          className={cn("fx-slide absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface", good ? "bg-success" : bad ? "bg-danger" : "bg-accent")}
          style={{ left: `${pos}%`, "--d": 400 } as React.CSSProperties}
        />
      </div>
      <p className="mt-1.5 text-[11px] text-muted-soft">
        {word} · norm {Math.round(b.mean)} ± {Math.round(b.sd)}
      </p>
    </div>
  );
}

/* ---------- lines ---------- */

/** Line with an optional shaded band (your norm) and an optional dashed reference (a goal). Single series, no axes. */
export function Trend({
  values,
  band,
  goal,
  className,
}: {
  values: (number | null)[];
  band?: { mean: number; sd: number };
  goal?: number;
  className?: string;
}) {
  const real = values.map((v, i) => (v == null ? null : { v, i })).filter((p): p is { v: number; i: number } => p != null);
  if (real.length < 2) return <div className={cn("h-16", className)} />;
  const pool = [...real.map((p) => p.v)];
  if (band) pool.push(band.mean - band.sd, band.mean + band.sd);
  if (goal != null) pool.push(goal);
  const min = Math.min(...pool);
  const max = Math.max(...pool);
  const span = max - min || 1;
  const W = 200;
  const H = 60;
  // Stretch across the days that have data, so a new device with 3 days still draws a full-width line.
  const firstI = real[0].i;
  const lastI = real[real.length - 1].i;
  const x = (i: number) => ((i - firstI) / (lastI - firstI || 1)) * W;
  const y = (v: number) => 6 + (1 - (v - min) / span) * (H - 12);
  const d = real.map((p, k) => `${k ? "L" : "M"}${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
  const end = real[real.length - 1];
  return (
    <div className={cn("relative h-16 w-full", className)} aria-hidden>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="fx-wipe absolute inset-0 size-full overflow-visible">
        {band && <rect x="0" width={W} y={y(band.mean + band.sd)} height={y(band.mean - band.sd) - y(band.mean + band.sd)} fill="var(--success-soft)" opacity="0.8" />}
        {goal != null && <line x1="0" x2={W} y1={y(goal)} y2={y(goal)} stroke="var(--foreground)" strokeOpacity="0.35" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />}
        <path d={d} fill="none" stroke="var(--accent)" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <span
        className="fx-pop absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent"
        style={{ left: `${(x(end.i) / W) * 100}%`, top: `${(y(end.v) / H) * 100}%`, "--d": 1000 } as React.CSSProperties}
      />
    </div>
  );
}

/** Sleep length against that day's resting heart rate, with the fitted line. */
export function Scatter({ points }: { points: { sleepMin: number; rhr: number }[] }) {
  if (points.length < 4) return null;
  const xs = points.map((p) => p.sleepMin / 60);
  const ys = points.map((p) => p.rhr);
  const x0 = Math.floor(Math.min(...xs) * 2) / 2;
  const x1 = Math.ceil(Math.max(...xs) * 2) / 2;
  const y0 = Math.floor(Math.min(...ys)) - 1;
  const y1 = Math.ceil(Math.max(...ys)) + 1;
  const px = (v: number) => ((v - x0) / (x1 - x0)) * 100;
  const py = (v: number) => (1 - (v - y0) / (y1 - y0)) * 100;
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  const sxx = xs.reduce((a, b) => a + (b - mx) ** 2, 0);
  const m = sxx ? xs.reduce((a, b, i) => a + (b - mx) * (ys[i] - my), 0) / sxx : 0;
  const yAt = (x: number) => my + m * (x - mx);
  return (
    <div role="img" aria-label="Scatter of sleep hours against resting heart rate">
      <div className="flex gap-2">
        <div className="relative h-44 w-8 shrink-0 font-mono text-[10px] text-muted-soft">
          <span className="absolute right-0 top-0">{y1}</span>
          <span className="absolute bottom-0 right-0">{y0}</span>
        </div>
        <div className="relative h-44 min-w-0 flex-1 border-b border-l border-border-strong">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="fx-wipe absolute inset-0 size-full" style={{ "--d": 900 } as React.CSSProperties}>
            <line x1={px(x0)} x2={px(x1)} y1={py(yAt(x0))} y2={py(yAt(x1))} stroke="var(--accent)" strokeWidth="1.5" strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
          </svg>
          {points.map((p, i) => (
            <span
              key={i}
              className="fx-pop absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-foreground/60"
              style={{ left: `${px(p.sleepMin / 60)}%`, top: `${py(p.rhr)}%`, "--d": 150 + i * 22 } as React.CSSProperties}
            />
          ))}
        </div>
      </div>
      <div className="mt-1.5 flex justify-between pl-10 font-mono text-[10px] text-muted-soft">
        <span>{x0}h sleep</span>
        <span>resting HR (bpm) ↑</span>
        <span>{x1}h</span>
      </div>
    </div>
  );
}

/* ---------- small pieces ---------- */

export function GoalMeter({ value, goal, className }: { value: number | null; goal: number; className?: string }) {
  const pct = value == null ? 0 : Math.min(100, (value / goal) * 100);
  return (
    <div className={cn("h-2 overflow-hidden rounded-full bg-surface-sunken", className)}>
      <div className={cn("fx-grow-x h-full rounded-full", pct >= 100 ? "bg-success" : "bg-accent")} style={{ width: `${pct}%`, "--d": 300 } as React.CSSProperties} />
    </div>
  );
}

export function SyncPill({ minutesAgo, device, sample }: { minutesAgo: number | null; device: string; sample?: boolean }) {
  let text = "Waiting for first sync";
  let live = false;
  if (sample) text = "Sample data";
  else if (minutesAgo != null) {
    const mins = Math.max(0, minutesAgo);
    live = mins < 360;
    text = mins < 2 ? "Synced just now" : mins < 60 ? `Synced ${mins} min ago` : mins < 1440 ? `Synced ${Math.round(mins / 60)} h ago` : `Synced ${Math.round(mins / 1440)} d ago`;
  }
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-border-strong bg-surface px-3 py-1.5 text-xs text-muted">
      <span className={cn("size-1.5 rounded-full", live ? "fx-ping bg-success" : sample ? "bg-caramel" : "bg-muted-soft")} />
      {device} · {text}
    </span>
  );
}

export function RecoveryChip({ state }: { state: "primed" | "steady" | "strained" | "unknown" }) {
  const map = {
    primed: ["Primed", "bg-success-soft text-success"],
    steady: ["Steady", "bg-accent-soft text-accent"],
    strained: ["Strained", "bg-danger-soft text-danger"],
    unknown: ["Building baseline", "bg-surface-sunken text-muted"],
  } as const;
  const [label, cls] = map[state];
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium", cls)}>{label}</span>;
}

/** Placeholder for a chart that needs more data. Says exactly how much more, so the empty space has a purpose. */
export function GhostPanel({ title, have, need, unit, className }: { title: string; have: number; need: number; unit: string; className?: string }) {
  const left = Math.max(0, need - have);
  return (
    <div className={cn("flex min-h-36 flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-border-strong px-5 py-6 text-center", className)}>
      <p className="text-sm text-muted">{title}</p>
      <p className="font-mono text-xs text-muted-soft">
        {have} of {need} {unit}{need === 1 ? "" : "s"}
        {left > 0 ? ` · ${left} more to go` : ""}
      </p>
    </div>
  );
}
