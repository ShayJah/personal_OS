import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { plural, type Milestone, type Progress } from "@/lib/fitness-progress";
import { GoalMeter } from "./parts";

const d = (ms: number) => ({ "--d": ms }) as CSSProperties;

function Row({ m, i }: { m: Milestone; i: number }) {
  return (
    <li style={d(300 + i * 80)} className="fx-rise grid grid-cols-[1.5rem_minmax(0,1fr)_3rem] items-start gap-x-3 py-3.5">
      <span
        className={cn(
          "mt-0.5 grid size-5 place-items-center rounded-full text-[11px] font-semibold",
          m.done ? "bg-success text-surface" : "border-2 border-border-strong text-transparent"
        )}
        aria-hidden
      >
        ✓
      </span>
      <div className="min-w-0">
        <p className={cn("text-[15px]", m.done ? "text-foreground" : "text-foreground")}>{m.label}</p>
        <p className="mt-0.5 text-xs leading-snug text-muted-soft">{m.done ? "Unlocked: " : "Unlocks "}{m.unlocks}</p>
        {!m.done && <GoalMeter value={m.have} goal={m.target} className="mt-2.5 h-1.5" />}
      </div>
      <p className="text-right font-mono text-xs tabular-nums text-muted">
        {m.done ? "Done" : `${m.have}/${m.target}`}
      </p>
    </li>
  );
}

/** Shown while a new device is still collecting history. Turns "empty" into "here is exactly what is coming and when". */
export function GettingToKnowYou({ progress }: { progress: Progress }) {
  const { daysTracked, goalDays, next, phase } = progress;
  const title = phase === "empty" ? "Waiting for your first night." : daysTracked < 7 ? "Early days. Keep wearing it." : "Nearly there. Keep going.";

  return (
    <Card className="fx-rise rounded-3xl p-5 sm:p-8" style={d(150)}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="eyebrow">Getting to know you</p>
        <p className="font-mono text-xs tabular-nums text-muted">
          Day {daysTracked} <span className="text-muted-soft">of {goalDays}</span>
        </p>
      </div>
      <h2 className="mt-2 max-w-md font-serif text-3xl leading-[1.05] sm:text-4xl">{title}</h2>

      <div className="mt-5">
        <GoalMeter value={daysTracked} goal={goalDays} />
        <div className="relative mt-1.5 h-4 font-mono text-[10px] text-muted-soft">
          {[7, 14, 28].map((n) => (
            <span key={n} className="absolute -translate-x-1/2 first:translate-x-0" style={{ left: `${(n / goalDays) * 100}%`, ...(n === 28 ? { transform: "translateX(-100%)" } : {}) }}>
              {n}
            </span>
          ))}
        </div>
      </div>

      {next && (
        <div className="mt-5 rounded-2xl bg-surface-sunken/55 p-4">
          <p className="text-xs text-muted">Next unlock</p>
          <p className="mt-1 font-mono text-2xl font-medium tracking-tight tabular-nums">
            {plural(next.remaining, next.unit)} <span className="text-sm font-normal text-muted">to go</span>
          </p>
          <p className="mt-1 text-sm leading-snug text-muted">{next.unlocks[0].toUpperCase() + next.unlocks.slice(1)}.</p>
        </div>
      )}

      <ul className="mt-3 divide-y divide-border">
        {progress.milestones.map((m, i) => (
          <Row key={m.id} m={m} i={i} />
        ))}
      </ul>

      {progress.tip && <p className="mt-2 rounded-xl border border-dashed border-border-strong px-4 py-3 text-sm text-muted">{progress.tip}</p>}
    </Card>
  );
}

/** One slim line for the dashboard card. */
export function ProgressStrip({ progress }: { progress: Progress }) {
  if (progress.phase === "established") return null;
  const { next } = progress;
  return (
    <div className="rounded-2xl bg-surface-sunken/55 p-3.5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-xs text-muted">Getting to know you</p>
        <p className="font-mono text-xs tabular-nums text-muted">
          Day {progress.daysTracked} <span className="text-muted-soft">of {progress.goalDays}</span>
        </p>
      </div>
      <GoalMeter value={progress.daysTracked} goal={progress.goalDays} className="mt-2 h-1.5" />
      <p className="mt-2 text-xs leading-snug text-muted-soft">
        {next ? `${plural(next.remaining, next.unit)} to go until ${next.unlocks}.` : "Everything is unlocked."}
      </p>
    </div>
  );
}
