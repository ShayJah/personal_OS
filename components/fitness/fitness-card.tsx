import type { CSSProperties } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { computeInsights } from "@/lib/fitness-insights";
import { buildWeekPlan, ringFractions } from "@/lib/fitness-plan";
import { computeProgress } from "@/lib/fitness-progress";
import { formatSleep, type FitnessData, type PlannedSession } from "@/lib/fitness-types";
import { CountUp } from "./count-up";
import { ActivityRings } from "./rings";
import { ProgressStrip } from "./getting-to-know-you";
import { SessionLegend, WeekStrip } from "./week-plan";
import { GoalMeter, StageBar, SyncPill, Trend } from "./parts";

/** Dashboard centerpiece: a rings graphic first, then sleep, gym, steps and heart in the order that matters to you. */
export function FitnessCard({ data, planned = [], timezone = "UTC" }: { data: FitnessData; planned?: PlannedSession[]; timezone?: string }) {
  const ins = computeInsights(data);
  const fr = ringFractions(data, ins);
  const progress = computeProgress(data);
  const plan = buildWeekPlan(data, ins, data.isSample ? [] : planned, timezone);
  const today = data.days[data.days.length - 1];
  const lastNight = [...data.days].reverse().find((d) => d.sleep && d.sleepMin != null);
  const stateColor = { primed: "text-success", steady: "text-accent", strained: "text-danger", unknown: "text-muted" }[ins.recovery.state];
  const stateWord = { primed: "Primed", steady: "Steady", strained: "Strained", unknown: "Learning" }[ins.recovery.state];

  return (
    <Card className="rounded-3xl p-5 sm:p-8">
      <div className="flex items-center justify-between gap-3">
        <p className="eyebrow">Body</p>
        <Link href="/fitness" className="text-xs text-muted hover:text-foreground">
          Fitness →
        </Link>
      </div>

      <div className="mt-4 grid grid-cols-1 items-center gap-6 sm:grid-cols-[13.5rem_minmax(0,1fr)] sm:gap-10">
        <ActivityRings
          className="max-w-[16rem] sm:max-w-none"
          label={`Sleep ${Math.round(fr.sleep * 100)}% of goal, gym ${ins.gym.sessions7} of ${fr.gymTarget} sessions, steps ${Math.round(fr.steps * 100)}% of goal, active minutes ${Math.round(fr.active * 100)}% of goal`}
          rings={[
            { key: "sleep", label: "Sleep", fraction: fr.sleep, color: "var(--violet)" },
            { key: "gym", label: "Gym", fraction: fr.gym, color: "var(--success)" },
            { key: "steps", label: "Steps", fraction: fr.steps, color: "var(--accent)" },
            { key: "active", label: "Active", fraction: fr.active, color: "var(--info)" },
          ]}
        >
          <p className="font-mono text-xl font-medium leading-none tabular-nums sm:text-2xl">
            {ins.sleep.lastMin != null ? <CountUp value={ins.sleep.lastMin} kind="sleep" delay={300} /> : "–"}
          </p>
          <p className={cn("mt-1.5 text-[10px] font-semibold uppercase tracking-[0.14em]", stateColor)}>{stateWord}</p>
        </ActivityRings>

        <div className="min-w-0 space-y-4">
          <p className="text-[15px] leading-snug text-muted">{ins.recovery.state !== "unknown" ? ins.headline : progress.phase === "empty" ? progress.message : "Early days. Keep wearing it, and this fills in."}</p>
          <WeekStrip plan={plan} />
          <SessionLegend />
        </div>
      </div>

      {progress.phase !== "established" && (
        <div className="mt-6">
          <ProgressStrip progress={progress} />
        </div>
      )}

      <div className="mt-7 grid grid-cols-1 gap-x-8 gap-y-6 border-t border-border-strong pt-6 sm:grid-cols-2">
        <div className="min-w-0">
          <p className="text-xs text-muted">Sleep</p>
          <p className="mt-1 font-mono text-3xl font-medium tracking-tight tabular-nums">{formatSleep(ins.sleep.lastMin)}</p>
          {lastNight?.sleep && <StageBar sleep={lastNight.sleep} className="mt-3" />}
          <p className="mt-2 text-xs text-muted-soft">
            {ins.sleep.debt7Min === 0 ? "No sleep debt this week" : `${formatSleep(ins.sleep.debt7Min)} short this week`}
            {ins.sleep.regularity ? ` · ${ins.sleep.regularity}` : ""}
          </p>
        </div>

        <div className="min-w-0">
          <p className="text-xs text-muted">Gym</p>
          <p className="mt-1 font-mono text-3xl font-medium tracking-tight tabular-nums">
            <CountUp value={ins.gym.sessions7} duration={700} delay={350} />
            <span className="ml-1.5 text-sm font-normal text-muted">of {fr.gymTarget} sessions</span>
          </p>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface-sunken">
            <div className="fx-grow-x h-full rounded-full bg-success" style={{ width: `${Math.min(100, fr.gym * 100)}%`, "--d": 400 } as CSSProperties} />
          </div>
          <p className="mt-2 text-xs text-muted-soft">
            {ins.gym.daysSinceLast == null ? "No sessions yet" : ins.gym.daysSinceLast === 0 ? "Trained today" : `Last session ${ins.gym.daysSinceLast} d ago`}
            {ins.running.km7 > 0 ? ` · ${ins.running.km7.toFixed(1)} km run` : ""}
          </p>
        </div>

        <div className="min-w-0">
          <p className="text-xs text-muted">Steps</p>
          <p className="mt-1 font-mono text-3xl font-medium tracking-tight tabular-nums">{today.steps != null ? <CountUp value={today.steps} delay={400} /> : "–"}</p>
          <GoalMeter value={today.steps} goal={data.goals.steps} className="mt-3" />
          <p className="mt-2 text-xs text-muted-soft">
            Goal {data.goals.steps.toLocaleString("en-US")}
            {ins.steps.avg7 != null ? ` · 7-day average ${Math.round(ins.steps.avg7).toLocaleString("en-US")}` : ""}
          </p>
        </div>

        <div className="min-w-0">
          <p className="text-xs text-muted">Resting heart rate</p>
          <p className="mt-1 font-mono text-3xl font-medium tracking-tight tabular-nums">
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
