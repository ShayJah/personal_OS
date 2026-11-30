import Link from "next/link";
import { Card } from "@/components/ui/card";
import { average, formatSleep, type FitnessData } from "@/lib/fitness-types";
import { DayBars, GoalMeter, SyncPill } from "./parts";

/** Dashboard centerpiece: today's steps up front, then sleep, heart rate and activity at a glance. */
export function FitnessCard({ data }: { data: FitnessData }) {
  const week = data.days.slice(-7);
  const today = data.days[data.days.length - 1];
  const hasAny = data.days.some((d) => d.steps != null || d.sleepMin != null);
  const stepAvg = average(week.map((d) => d.steps));
  const hrDelta =
    today.restingHr != null && average(data.days.slice(-8, -1).map((d) => d.restingHr)) != null
      ? Math.round(today.restingHr - average(data.days.slice(-8, -1).map((d) => d.restingHr))!)
      : null;

  return (
    <Card className="rounded-3xl p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="eyebrow">Body</p>
        <Link href="/fitness" className="text-xs text-muted hover:text-foreground">
          Fitness →
        </Link>
      </div>

      {!hasAny ? (
        <div className="mt-4">
          <h2 className="font-serif text-3xl leading-[1.1] sm:text-4xl">Your numbers land here.</h2>
          <p className="mt-3 max-w-md text-[15px] leading-relaxed text-muted">
            Steps, sleep and resting heart rate show up once {data.deviceLabel} has synced for the first time.
          </p>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] md:gap-10">
          <div className="min-w-0">
            <p className="text-xs text-muted">Steps today</p>
            <p className="mt-1 font-mono text-5xl font-medium tracking-tight tabular-nums sm:text-6xl">
              {today.steps?.toLocaleString("en-US") ?? "–"}
            </p>
            <GoalMeter value={today.steps} goal={data.goals.steps} className="mt-4" />
            <p className="mt-2 text-xs text-muted-soft">
              Goal {data.goals.steps.toLocaleString("en-US")}
              {stepAvg != null && <> · 7-day average {Math.round(stepAvg).toLocaleString("en-US")}</>}
            </p>
          </div>
          <div className="min-w-0">
            <p className="mb-3 text-xs text-muted">Last 7 days</p>
            <DayBars days={week} pick={(d) => d.steps} goal={data.goals.steps} label="Steps for the last 7 days" />
          </div>
        </div>
      )}

      {hasAny && (
        <dl className="mt-6 grid grid-cols-3 gap-x-4 border-t border-border-strong pt-5 sm:divide-x sm:divide-border-strong">
          {[
            { k: "Sleep", v: formatSleep(today.sleepMin), s: `goal ${formatSleep(data.goals.sleepMin)}` },
            {
              k: "Resting HR",
              v: today.restingHr != null ? `${today.restingHr}` : "–",
              s: hrDelta == null ? "bpm" : `bpm · ${hrDelta > 0 ? "+" : ""}${hrDelta} vs week`,
            },
            { k: "Active", v: today.activeMin != null ? `${today.activeMin}` : "–", s: `min · goal ${data.goals.activeMin}` },
          ].map((s, i) => (
            <div key={s.k} className={i > 0 ? "sm:pl-6" : ""}>
              <dt className="text-xs text-muted">{s.k}</dt>
              <dd className="mt-1 font-mono text-xl font-medium tracking-tight tabular-nums sm:text-3xl">{s.v}</dd>
              <p className="mt-0.5 text-[11px] text-muted-soft sm:text-xs">{s.s}</p>
            </div>
          ))}
        </dl>
      )}

      <div className="mt-5">
        <SyncPill lastSync={data.lastSync} device={data.deviceLabel} />
      </div>
    </Card>
  );
}
