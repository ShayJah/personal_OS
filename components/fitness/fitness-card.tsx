import type { CSSProperties } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { computeInsights } from "@/lib/fitness-insights";
import { formatSleep, type FitnessData } from "@/lib/fitness-types";
import { CountUp } from "./count-up";
import { GoalMeter, RecoveryChip, StageBar, SyncPill, Trend } from "./parts";

/** Dashboard centerpiece: the day's read first, then sleep, gym, steps and heart in the order that matters to you. */
export function FitnessCard({ data }: { data: FitnessData }) {
  const ins = computeInsights(data);
  const today = data.days[data.days.length - 1];
  const lastNight = [...data.days].reverse().find((d) => d.sleep && d.sleepMin != null);
  // Rolling 7 days ending today, so the strip matches the "sessions in 7 days" number.
  const byDate = new Map(ins.grid.map((c) => [c.date, c]));
  const weekDots = data.days.slice(-7).map((d) => ({ date: d.date, gym: byDate.get(d.date)?.gym ?? false, run: byDate.get(d.date)?.run ?? false }));

  return (
    <Card className="rounded-3xl p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <p className="eyebrow">Body</p>
          <RecoveryChip state={ins.recovery.state} />
        </div>
        <Link href="/fitness" className="text-xs text-muted hover:text-foreground">
          Fitness →
        </Link>
      </div>

      <h2 style={{ "--d": 100 } as CSSProperties} className="fx-rise mt-3 max-w-xl font-serif text-3xl leading-[1.1] sm:text-4xl">{ins.headline}</h2>

      <div className="mt-6 grid grid-cols-1 gap-x-8 gap-y-6 border-t border-border-strong pt-6 sm:grid-cols-2">
        {/* Sleep, first */}
        <div className="min-w-0">
          <p className="text-xs text-muted">Sleep</p>
          <p className="mt-1 font-mono text-4xl font-medium tracking-tight tabular-nums">{ins.sleep.lastMin != null ? <CountUp value={ins.sleep.lastMin} kind="sleep" delay={250} /> : "–"}</p>
          {lastNight?.sleep && <StageBar sleep={lastNight.sleep} className="mt-3" />}
          <p className="mt-2 text-xs text-muted-soft">
            {ins.sleep.debt7Min === 0 ? "No sleep debt this week" : `${formatSleep(ins.sleep.debt7Min)} short this week`}
            {ins.sleep.regularity ? ` · ${ins.sleep.regularity}` : ""}
          </p>
        </div>

        {/* Gym */}
        <div className="min-w-0">
          <p className="text-xs text-muted">Gym</p>
          <p className="mt-1 font-mono text-4xl font-medium tracking-tight tabular-nums">
            <CountUp value={ins.gym.sessions7} duration={700} delay={350} />
            <span className="ml-1.5 text-sm font-normal text-muted">sessions in 7 days</span>
          </p>
          <div className="mt-3 flex gap-1.5" aria-hidden>
            {weekDots.map((c, i) => (
              <span key={c.date} style={{ "--d": 450 + i * 70 } as CSSProperties} className={cn("fx-grow-x h-2.5 flex-1 rounded-full", c.gym && c.run ? "bg-[linear-gradient(90deg,var(--success)_50%,var(--caramel)_50%)]" : c.gym ? "bg-success" : c.run ? "bg-caramel" : "bg-surface-sunken")} />
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-soft">
            {ins.gym.daysSinceLast == null ? "No sessions yet" : ins.gym.daysSinceLast === 0 ? "Trained today" : `Last session ${ins.gym.daysSinceLast} d ago`}
            {ins.running.km7 > 0 ? ` · ${ins.running.km7.toFixed(1)} km run` : ""}
          </p>
        </div>

        {/* Steps */}
        <div className="min-w-0">
          <p className="text-xs text-muted">Steps</p>
          <p className="mt-1 font-mono text-4xl font-medium tracking-tight tabular-nums">{today.steps != null ? <CountUp value={today.steps} delay={400} /> : "–"}</p>
          <GoalMeter value={today.steps} goal={data.goals.steps} className="mt-3" />
          <p className="mt-2 text-xs text-muted-soft">
            Goal {data.goals.steps.toLocaleString("en-US")}
            {ins.steps.avg7 != null ? ` · 7-day average ${Math.round(ins.steps.avg7).toLocaleString("en-US")}` : ""}
          </p>
        </div>

        {/* Heart */}
        <div className="min-w-0">
          <p className="text-xs text-muted">Resting heart rate</p>
          <p className="mt-1 font-mono text-4xl font-medium tracking-tight tabular-nums">
            {today.restingHr ?? "–"}
            <span className="ml-1.5 text-sm font-normal text-muted">bpm</span>
          </p>
          <Trend values={data.days.slice(-14).map((d) => d.restingHr)} band={ins.recovery.rhr ? { mean: ins.recovery.rhr.mean, sd: ins.recovery.rhr.sd } : undefined} className="mt-1 h-10" />
          <p className="mt-1 text-xs text-muted-soft">
            {today.hrv != null ? `HRV ${today.hrv} ms` : "No HRV yet"}
            {ins.recovery.hrv ? ` · norm ${Math.round(ins.recovery.hrv.mean)}` : ""}
          </p>
        </div>
      </div>

      <div className="mt-6">
        <SyncPill minutesAgo={data.syncedMinutesAgo} device={data.deviceLabel} sample={data.isSample} />
      </div>
    </Card>
  );
}
