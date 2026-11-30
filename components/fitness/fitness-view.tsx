import { Card } from "@/components/ui/card";
import { average, formatSleep, type FitnessData } from "@/lib/fitness-types";
import { DayBars, GoalMeter, Sparkline, SyncPill } from "./parts";

const longDay = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" });

function Trend({
  title,
  value,
  unit,
  note,
  children,
}: {
  title: string;
  value: string;
  unit?: string;
  note: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="rounded-3xl">
      <p className="eyebrow">{title}</p>
      <p className="mt-2 font-mono text-4xl font-medium tracking-tight tabular-nums">
        {value}
        {unit && <span className="ml-1.5 text-sm font-normal text-muted">{unit}</span>}
      </p>
      <p className="mt-0.5 text-xs text-muted-soft">{note}</p>
      <div className="mt-5">{children}</div>
    </Card>
  );
}

export function FitnessView({ data }: { data: FitnessData }) {
  const today = data.days[data.days.length - 1];
  const week = data.days.slice(-7);
  const hasAny = data.days.some((d) => d.steps != null || d.sleepMin != null || d.restingHr != null);
  const stepAvg = average(week.map((d) => d.steps));
  const sleepAvg = average(week.map((d) => d.sleepMin));
  const hrAvg = average(week.map((d) => d.restingHr));
  const goalDays = week.filter((d) => d.steps != null && d.steps >= data.goals.steps).length;

  return (
    <div className="mx-auto w-full max-w-6xl pb-16 md:pb-0">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-8">
        <div>
          <p className="eyebrow">Fitness</p>
          <h1 className="mt-1 font-serif text-4xl sm:text-5xl">{longDay.format(new Date(`${today.date}T00:00:00Z`))}</h1>
        </div>
        <SyncPill lastSync={data.lastSync} device={data.deviceLabel} />
      </header>

      {!hasAny ? (
        <Card className="rounded-3xl p-8 sm:p-12">
          <h2 className="font-serif text-3xl sm:text-4xl">Waiting for your first sync.</h2>
          <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-muted">
            Once {data.deviceLabel} data arrives, this page shows today&apos;s steps, last night&apos;s sleep, resting heart
            rate and a two-week trend. Strength sessions from Hevy appear below as they sync.
          </p>
        </Card>
      ) : (
        <div className="space-y-4 lg:space-y-5">
          <Card className="rounded-3xl p-5 sm:p-8">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:gap-12">
              <div className="min-w-0">
                <p className="text-xs text-muted">Steps today</p>
                <p className="mt-1 font-mono text-6xl font-medium tracking-tight tabular-nums sm:text-7xl">
                  {today.steps?.toLocaleString("en-US") ?? "–"}
                </p>
                <GoalMeter value={today.steps} goal={data.goals.steps} className="mt-5" />
                <p className="mt-2 text-xs text-muted-soft">
                  {today.steps != null && today.steps < data.goals.steps
                    ? `${(data.goals.steps - today.steps).toLocaleString("en-US")} to your ${data.goals.steps.toLocaleString("en-US")} goal`
                    : `Goal of ${data.goals.steps.toLocaleString("en-US")} reached`}
                </p>
                <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-border-strong pt-5">
                  <div>
                    <dt className="text-xs text-muted">Active minutes</dt>
                    <dd className="mt-1 font-mono text-2xl tabular-nums">{today.activeMin ?? "–"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Calories</dt>
                    <dd className="mt-1 font-mono text-2xl tabular-nums">{today.calories?.toLocaleString("en-US") ?? "–"}</dd>
                  </div>
                </dl>
              </div>
              <div className="min-w-0">
                <div className="mb-3 flex items-baseline justify-between gap-3">
                  <p className="text-xs text-muted">Steps, last 14 days</p>
                  <p className="text-xs text-muted-soft">Dashed line is your goal</p>
                </div>
                <DayBars days={data.days} pick={(d) => d.steps} goal={data.goals.steps} tall label="Steps for the last 14 days" />
                <p className="mt-4 text-sm text-muted">
                  {goalDays} of the last 7 days at goal
                  {stepAvg != null && <> · averaging {Math.round(stepAvg).toLocaleString("en-US")} steps</>}.
                </p>
              </div>
            </div>
          </Card>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:gap-5">
            <Trend
              title="Sleep"
              value={formatSleep(today.sleepMin)}
              note={sleepAvg != null ? `7-day average ${formatSleep(sleepAvg)}` : "No sleep recorded"}
            >
              <DayBars days={week} pick={(d) => d.sleepMin} goal={data.goals.sleepMin} label="Sleep for the last 7 nights" />
            </Trend>
            <Trend
              title="Resting heart rate"
              value={today.restingHr != null ? String(today.restingHr) : "–"}
              unit="bpm"
              note={hrAvg != null ? `7-day average ${Math.round(hrAvg)} bpm` : "No heart rate recorded"}
            >
              <Sparkline values={data.days.map((d) => d.restingHr)} className="h-24" />
              <p className="mt-1.5 text-[10px] text-muted-soft">Last 14 days</p>
            </Trend>
          </div>
        </div>
      )}

      <Card className="mt-4 rounded-3xl lg:mt-5">
        <div className="flex items-baseline justify-between">
          <p className="eyebrow">Strength</p>
          <span className="text-xs text-muted-soft">from Hevy</span>
        </div>
        {data.workouts.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No workouts yet. Sessions logged in Hevy show up here after a sync.</p>
        ) : (
          <ul className="mt-2 divide-y divide-border">
            {data.workouts.map((w) => (
              <li key={w.id} className="flex items-center gap-4 py-3">
                <span className="w-24 shrink-0 font-mono text-xs text-muted">
                  {longDay.format(new Date(w.startAt))}
                </span>
                <span className="min-w-0 flex-1 truncate text-[15px]">{w.title}</span>
                <span className="hidden shrink-0 font-mono text-xs text-muted sm:block">
                  {w.exerciseCount} exercises · {w.durationMin} min
                </span>
                <span className="shrink-0 font-mono text-sm tabular-nums">{w.volumeKg.toLocaleString("en-US")} kg</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
