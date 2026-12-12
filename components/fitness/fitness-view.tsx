import type { CSSProperties } from "react";
import { PageHeader } from "@/components/layout/page-header";
import type { BodyStats } from "@/lib/body";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { computeInsights, type Insights } from "@/lib/fitness-insights";
import { buildWeekPlan, ringFractions } from "@/lib/fitness-plan";
import { computeProgress } from "@/lib/fitness-progress";
import type { FitnessContext } from "@/lib/training";
import { formatAgo, formatClock, formatPace, formatSleep, type FitnessData } from "@/lib/fitness-types";
import { CountUp } from "./count-up";
import { ActivityRings } from "./rings";
import { GettingToKnowYou } from "./getting-to-know-you";
import { Connections } from "./connections";
import { SessionLegend, WeekPlan, WeekStrip } from "./week-plan";
import {
  BaselineStrip,
  GhostPanel,
  GoalMeter,
  Hypnogram,
  Scatter,
  SleepWindows,
  StageBar,
  StageLegend,
  SyncPill,
  Trend,
} from "./parts";

const longDay = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
const shortDay = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

/** Nights with stage or window detail, which the bedtime-to-wake chart needs. */
const last14Nights = (data: FitnessData) => data.days.slice(-14).filter((d) => d.sleep).length;
const today0 = (data: FitnessData) => data.days[data.days.length - 1];
const d = (ms: number) => ({ "--d": ms }) as CSSProperties;

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "good" | "bad" }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={cn("mt-1 font-mono text-2xl font-medium tracking-tight tabular-nums", tone === "bad" && "text-danger", tone === "good" && "text-success")}>{value}</dd>
      {sub && <p className="mt-0.5 text-xs text-muted-soft">{sub}</p>}
    </div>
  );
}

function SectionLabel({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <p className="eyebrow">{children}</p>
      {aside && <span className="text-xs text-muted-soft">{aside}</span>}
    </div>
  );
}

export function FitnessView({ data, context, body }: { data: FitnessData; context: FitnessContext; body?: BodyStats }) {
  const ins: Insights = computeInsights(data);
  const fr = ringFractions(data, ins);
  const progress = computeProgress(data);
  const hasPoints = (vals: (number | null)[]) => vals.filter((v) => v != null).length >= 2;
  const nightsLogged = last14Nights(data);
  const plan = buildWeekPlan(data, ins, data.isSample ? [] : context.planned, context.timezone);
  const stateColor = { primed: "text-success", steady: "text-accent", strained: "text-danger", unknown: "text-muted" }[ins.recovery.state];
  const stateWord = { primed: "Primed", steady: "Steady", strained: "Strained", unknown: "Learning" }[ins.recovery.state];
  const tiles = [
    { label: "Sleep", color: "var(--violet)", value: formatSleep(ins.sleep.lastMin), sub: `goal ${formatSleep(data.goals.sleepMin)}` },
    { label: "Gym", color: "var(--success)", value: `${ins.gym.sessions7}/${fr.gymTarget}`, sub: "sessions, 7 days" },
    { label: "Steps", color: "var(--accent)", value: today0(data).steps?.toLocaleString("en-US") ?? "–", sub: `goal ${data.goals.steps.toLocaleString("en-US")}` },
    { label: "Active", color: "var(--info)", value: today0(data).activeMin != null ? `${today0(data).activeMin} min` : "–", sub: `goal ${data.goals.activeMin} min` },
  ];
  const days = data.days;
  const today = days[days.length - 1];
  const last14 = days.slice(-14);
  const lastNight = [...days].reverse().find((d) => d.sleep && d.sleepMin != null) ?? null;
  const sleep = ins.sleep;

  return (
    <div className="mx-auto w-full max-w-6xl pb-16 md:pb-0">
      <PageHeader
        eyebrow={longDay.format(new Date(`${today.date}T00:00:00Z`))}
        title="Fitness"
        summary={ins.recovery.state === "unknown" ? "Sleep, recovery, training and weight in one place." : ins.headline}
        actions={
          <>
            {body?.weightKg != null && (
              <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-surface px-3 text-xs">
                <span className="font-mono font-medium tabular-nums">{body.weightKg.toFixed(1)} kg</span>
                {body.weekChangeKg != null && (
                  <span className="text-muted">
                    {body.weekChangeKg > 0 ? "+" : ""}
                    {body.weekChangeKg.toFixed(1)} this week
                  </span>
                )}
              </span>
            )}
            <SyncPill minutesAgo={data.syncedMinutesAgo} device={data.deviceLabel} sample={data.isSample} />
          </>
        }
      />

      {data.isSample && (
        <p className="mb-4 rounded-2xl border border-border-strong bg-surface-sunken/60 px-4 py-3 text-sm text-muted lg:mb-5">
          These are example numbers. They are replaced by your own the first time {data.deviceLabel} syncs.
        </p>
      )}

      <div className="space-y-4 lg:space-y-5">
        {/* Hero: the day as a picture first, words second */}
        <Card className="fx-rise rounded-3xl p-5 sm:p-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-[minmax(0,19rem)_minmax(0,1fr)] md:items-center md:gap-12">
            <div>
              <ActivityRings
                label={`Sleep ${Math.round(fr.sleep * 100)}% of goal, gym ${ins.gym.sessions7} of ${fr.gymTarget} sessions, steps ${Math.round(fr.steps * 100)}% of goal, active minutes ${Math.round(fr.active * 100)}% of goal`}
                rings={[
                  { key: "sleep", label: "Sleep", fraction: fr.sleep, color: "var(--violet)" },
                  { key: "gym", label: "Gym", fraction: fr.gym, color: "var(--success)" },
                  { key: "steps", label: "Steps", fraction: fr.steps, color: "var(--accent)" },
                  { key: "active", label: "Active", fraction: fr.active, color: "var(--info)" },
                ]}
              >
                <p className="font-mono text-2xl font-medium leading-none tabular-nums sm:text-[1.75rem]">
                  {ins.sleep.lastMin != null ? <CountUp value={ins.sleep.lastMin} kind="sleep" delay={400} /> : "–"}
                </p>
                <p className={cn("mt-2 text-[11px] font-semibold uppercase tracking-[0.14em]", stateColor)}>{stateWord}</p>
              </ActivityRings>
              <p className="mt-5 text-center text-[15px] leading-snug text-muted md:text-left">{ins.recovery.state === "unknown" ? progress.message : ins.headline}</p>
            </div>

            <div className="min-w-0 space-y-7">
              <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-2 xl:grid-cols-4">
                {tiles.map((t, i) => (
                  <li key={t.label} style={d(200 + i * 80)} className="fx-rise rounded-2xl bg-surface-sunken/55 p-3.5">
                    <p className="flex items-center gap-2 text-xs text-muted">
                      <span className="size-2.5 rounded-full" style={{ background: t.color }} />
                      {t.label}
                    </p>
                    <p className="mt-1.5 font-mono text-xl font-medium tracking-tight tabular-nums">{t.value}</p>
                    <p className="mt-0.5 text-[11px] text-muted-soft">{t.sub}</p>
                  </li>
                ))}
              </ul>

              <div>
                <SectionLabel aside="Open calendar →">This week</SectionLabel>
                <div className="mt-3"><WeekStrip plan={plan} /></div>
                <div className="mt-3"><SessionLegend /></div>
              </div>

              <div className="grid grid-cols-1 gap-5 border-t border-border-strong pt-6 sm:grid-cols-2">
                {ins.recovery.hrv && <BaselineStrip label="HRV against your norm" unit="ms" b={ins.recovery.hrv} />}
                {ins.recovery.rhr && <BaselineStrip label="Resting HR against your norm" unit="bpm" b={ins.recovery.rhr} lowerIsBetter />}
                {!ins.recovery.hrv && !ins.recovery.rhr && (
                  <GhostPanel className="sm:col-span-2" title="Your personal heart-rate range appears here" have={progress.milestones[1].have} need={progress.milestones[1].target} unit="day" />
                )}
              </div>
            </div>
          </div>
        </Card>

        {progress.phase !== "established" && <GettingToKnowYou progress={progress} />}

        {/* Sleep */}
        <Card className="fx-rise rounded-3xl p-5 sm:p-8" style={d(120)}>
          <SectionLabel aside={sleep.avgBedMin != null && sleep.avgWakeMin != null ? `Usually ${formatClock(sleep.avgBedMin)} to ${formatClock(sleep.avgWakeMin)}` : undefined}>
            Sleep
          </SectionLabel>
          <div className="mt-4 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-12">
            <div className="min-w-0">
              <p className="text-xs text-muted">{lastNight && lastNight.date === today.date ? "Last night" : lastNight ? shortDay.format(new Date(`${lastNight.date}T00:00:00Z`)) : "Last night"}</p>
              <p className="mt-1 font-mono text-6xl font-medium tracking-tight tabular-nums sm:text-7xl">{sleep.lastMin != null ? <CountUp value={sleep.lastMin} kind="sleep" delay={300} /> : "–"}</p>
              {sleep.deltaVsAvgMin != null && (
                <p className="mt-2 text-sm text-muted">
                  {Math.abs(sleep.deltaVsAvgMin) < 5 ? "Right at" : `${Math.abs(sleep.deltaVsAvgMin)} min ${sleep.deltaVsAvgMin > 0 ? "above" : "below"}`} your 30-day average of {formatSleep(sleep.avg30)}
                </p>
              )}
              {lastNight?.sleep && (
                <div className="mt-6 space-y-4">
                  <StageBar sleep={lastNight.sleep} />
                  <StageLegend sleep={lastNight.sleep} />
                  {lastNight.sleep.segments && (
                    <div className="pt-2">
                      <Hypnogram segments={lastNight.sleep.segments} />
                      <div className="mt-1 flex justify-between pl-12 font-mono text-[10px] text-muted-soft">
                        <span>{formatClock(lastNight.sleep.bedMin)}</span>
                        <span>{formatClock(lastNight.sleep.wakeMin)}</span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="min-w-0">
              <p className="mb-3 text-xs text-muted">Bedtime to wake, last 14 nights</p>
              {nightsLogged >= 2 ? (
                <SleepWindows days={last14} goalMin={data.goals.sleepMin} />
              ) : (
                <GhostPanel className="min-h-56" title="Each night becomes a bar from bedtime to wake time" have={nightsLogged} need={2} unit="night" />
              )}
            </div>
          </div>
          <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-border-strong pt-6 sm:grid-cols-4 sm:gap-y-0 sm:divide-x sm:divide-border-strong">
            <Stat label="Sleep debt, 7 nights" value={sleep.debt7Min === 0 ? "None" : formatSleep(sleep.debt7Min)} sub={`against ${formatSleep(data.goals.sleepMin)} a night`} tone={sleep.debt7Min >= 120 ? "bad" : sleep.debt7Min === 0 ? "good" : undefined} />
            <div className="sm:pl-6"><Stat label="7-night average" value={formatSleep(sleep.avg7)} sub={`${sleep.nightsLogged7} nights logged`} /></div>
            <div className="sm:pl-6"><Stat label="Bedtime regularity" value={sleep.bedtimeSdMin != null ? `±${Math.round(sleep.bedtimeSdMin)} min` : "–"} sub={sleep.regularity ?? "needs more nights"} /></div>
            <div className="sm:pl-6"><Stat label="Deep + REM" value={sleep.stagePct ? `${sleep.stagePct.deep + sleep.stagePct.rem}%` : "–"} sub={sleep.stagePct ? `${sleep.stagePct.deep}% deep, ${sleep.stagePct.rem}% REM` : undefined} /></div>
          </dl>
        </Card>

        {/* Gym */}
        <Card className="fx-rise rounded-3xl p-5 sm:p-8" style={d(240)}>
          <SectionLabel aside="from Hevy">Gym</SectionLabel>
          <div className="mt-4 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] lg:gap-12">
            <div className="min-w-0">
              <p className="text-xs text-muted">Sessions, last 7 days</p>
              <p className="mt-1 font-mono text-6xl font-medium tracking-tight tabular-nums"><CountUp value={ins.gym.sessions7} delay={400} duration={700} /></p>
              <p className="mt-2 text-sm text-muted">
                {ins.gym.perWeekAvg != null ? `You usually do ${ins.gym.perWeekAvg.toFixed(1)} a week. ` : ""}
                {ins.gym.daysSinceLast == null ? "No sessions logged yet." : ins.gym.daysSinceLast === 0 ? "You trained today." : `Last one was ${ins.gym.daysSinceLast} day${ins.gym.daysSinceLast === 1 ? "" : "s"} ago.`}
              </p>
              <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-border-strong pt-5">
                <Stat label="Volume, 7 days" value={`${Math.round(ins.gym.volume7 / 100) / 10}k kg`} sub={ins.gym.volumeDeltaPct == null ? undefined : `${ins.gym.volumeDeltaPct >= 0 ? "+" : ""}${ins.gym.volumeDeltaPct}% vs 4-week avg`} />
                <Stat label="Lifts tracked" value={String(ins.gym.lifts.length)} sub="with 2+ sessions" />
              </dl>
              <div className="mt-6">
                <p className="mb-2 text-xs text-muted">Last 8 weeks</p>
                <TrainingGrid grid={ins.grid} />
              </div>
            </div>
            <div className="min-w-0">
              <p className="mb-1 text-xs text-muted">Estimated one-rep max, best set per session</p>
              {ins.gym.lifts.length === 0 ? (
                <p className="mt-3 text-sm text-muted">Log the same lift in two sessions and its trend shows up here.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {ins.gym.lifts.map((l, i) => (
                    <li key={l.name} style={d(500 + i * 90)} className="fx-rise fx-hover grid grid-cols-[minmax(0,1fr)_5.5rem_4.5rem] items-center gap-3 py-3 sm:grid-cols-[minmax(0,1fr)_8rem_6rem]">
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 text-[15px]">
                          <span className="truncate">{l.name}</span>
                          {l.isPr && <span className="shrink-0 rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-success">PR</span>}
                        </p>
                        <p className="font-mono text-xs text-muted">{l.latestSet} · {l.sessions} sessions</p>
                      </div>
                      <Trend values={l.series} className="h-8" />
                      <div className="text-right">
                        <p className="font-mono text-lg tabular-nums">{l.latestE1rm} kg</p>
                        <p className={cn("font-mono text-xs", l.deltaKg >= 0 ? "text-success" : "text-danger")}>{l.deltaKg >= 0 ? "+" : ""}{l.deltaKg} kg</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {data.workouts.length > 0 && (
                <div className="mt-5 border-t border-border-strong pt-4">
                  <p className="mb-1 text-xs text-muted">Recent sessions</p>
                  <ul className="divide-y divide-border">
                    {data.workouts.slice(0, 3).map((w) => (
                      <li key={w.id} className="flex items-center gap-4 py-2.5">
                        <span className="w-24 shrink-0 font-mono text-xs text-muted">{shortDay.format(new Date(w.startAt))}</span>
                        <span className="min-w-0 flex-1 truncate text-[15px]">{w.title}</span>
                        <span className="hidden shrink-0 font-mono text-xs text-muted sm:block">{w.durationMin} min</span>
                        <span className="shrink-0 font-mono text-sm tabular-nums">{w.volumeKg.toLocaleString("en-US")} kg</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* Plan */}
        <Card className="fx-rise rounded-3xl p-5 sm:p-8" style={d(300)}>
          <SectionLabel aside={context.connections.googleCalendar ? "Syncs to Google Calendar" : "Calendar and tasks"}>This week</SectionLabel>
          <h3 className="mt-2 max-w-md font-serif text-2xl uppercase leading-tight tracking-wide">What you did and what is next</h3>
          <div className="mt-3">
            <WeekPlan plan={plan} timezone={context.timezone} canPlan={!data.isSample} />
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted-soft">
            {data.isSample
              ? "Suggestions here come from the sample data. After your first sync they follow your real training days."
              : "Suggestions follow the weekdays you usually train. Adding one creates a calendar event and a linked task due that day."}
          </p>
        </Card>

        {/* Steps, running, heart */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-5">
          <Card className="fx-rise rounded-3xl" style={d(360)}>
            <SectionLabel>Steps</SectionLabel>
            <p className="mt-3 font-mono text-4xl font-medium tracking-tight tabular-nums">{ins.steps.today != null ? <CountUp value={ins.steps.today} delay={450} /> : "–"}</p>
            <GoalMeter value={ins.steps.today} goal={data.goals.steps} className="mt-3" />
            <p className="mt-2 text-xs text-muted-soft">Goal {data.goals.steps.toLocaleString("en-US")}</p>
            <div className="mt-5">
              {hasPoints(days.map((d) => d.steps)) ? <Trend values={days.map((d) => d.steps)} goal={data.goals.steps} /> : <GhostPanel className="min-h-16 py-4" title="Your step trend draws itself" have={days.filter((d) => d.steps != null).length} need={2} unit="day" />}
            </div>
            <p className="mt-1 text-[10px] text-muted-soft">Last 30 days, dashed line is your goal</p>
            <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-border-strong pt-4">
              <Stat label="7-day average" value={ins.steps.avg7 != null ? Math.round(ins.steps.avg7).toLocaleString("en-US") : "–"} />
              <Stat label="Goal streak" value={`${ins.steps.streak} d`} sub={`${ins.steps.atGoal7} of last 7`} />
            </dl>
          </Card>

          <Card className="fx-rise rounded-3xl" style={d(450)}>
            <SectionLabel>Running</SectionLabel>
            <p className="mt-3 font-mono text-4xl font-medium tracking-tight tabular-nums">
              <CountUp value={ins.running.km7} kind="decimal1" delay={540} />
              <span className="ml-1.5 text-sm font-normal text-muted">km this week</span>
            </p>
            <p className="mt-1 text-xs text-muted-soft">
              {ins.running.kmPrev7 > 0 ? `${ins.running.kmPrev7.toFixed(1)} km the week before` : "No runs the week before"}
            </p>
            <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-border-strong pt-4">
              <Stat label="Average pace" value={ins.running.paceMinPerKm ? `${formatPace(ins.running.paceMinPerKm)}` : "–"} sub="min per km, 30 days" />
              <Stat label="Longest run" value={ins.running.longestKm30 ? `${ins.running.longestKm30.toFixed(1)} km` : "–"} sub="last 30 days" />
            </dl>
            {ins.running.recent.length === 0 && (
              <p className="mt-4 border-t border-border-strong pt-4 text-sm text-muted">No runs yet. Your first run shows up here after it syncs, with pace and heart rate.</p>
            )}
            {ins.running.recent.length > 0 && (
              <ul className="mt-4 divide-y divide-border border-t border-border-strong">
                {ins.running.recent.map((r) => (
                  <li key={r.date} className="flex items-center justify-between gap-3 py-2 font-mono text-xs">
                    <span className="text-muted">{shortDay.format(new Date(`${r.date}T00:00:00Z`))}</span>
                    <span className="tabular-nums">{r.km.toFixed(1)} km</span>
                    <span className="tabular-nums text-muted">{formatPace(r.pace)} /km{r.avgHr ? ` · ${r.avgHr}` : ""}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="fx-rise rounded-3xl" style={d(540)}>
            <SectionLabel>Heart</SectionLabel>
            <p className="mt-3 font-mono text-4xl font-medium tracking-tight tabular-nums">
              {today.restingHr ?? "–"}
              <span className="ml-1.5 text-sm font-normal text-muted">bpm resting</span>
            </p>
            <p className="mt-1 text-xs text-muted-soft">Shaded band is your usual range</p>
            <div className="mt-5">
              {!hasPoints(days.map((d) => d.restingHr)) && <GhostPanel className="min-h-16 py-4" title="Your heart-rate line draws itself" have={days.filter((d) => d.restingHr != null).length} need={2} unit="day" />}
              {hasPoints(days.map((d) => d.restingHr)) && <Trend values={days.map((d) => d.restingHr)} band={ins.recovery.rhr ? { mean: ins.recovery.rhr.mean, sd: ins.recovery.rhr.sd } : undefined} />}
            </div>
            <p className="mt-1 text-[10px] text-muted-soft">Last 30 days</p>
            <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-border-strong pt-4">
              <Stat label="HRV" value={today.hrv != null ? `${today.hrv} ms` : "–"} sub={ins.recovery.hrv ? `norm ${Math.round(ins.recovery.hrv.mean)} ms` : undefined} />
              <Stat label="Active minutes" value={today.activeMin != null ? String(today.activeMin) : "–"} sub={`goal ${data.goals.activeMin}`} />
            </dl>
          </Card>
        </div>

        {/* What the numbers say */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-5">
          <Card className="fx-rise rounded-3xl p-5 sm:p-8" style={d(630)}>
            <SectionLabel>What moves your recovery</SectionLabel>
            <h3 className="mt-2 max-w-md font-serif text-2xl uppercase leading-tight tracking-wide">Sleep against resting heart rate</h3>
            <div className="mt-5">
              {ins.correlation.points.length >= 4 ? <Scatter points={ins.correlation.points} /> : <GhostPanel className="min-h-44" title="Sleep against resting heart rate" have={ins.correlation.points.length} need={8} unit="night" />}
            </div>
            <p className="mt-5 max-w-lg text-sm leading-relaxed text-muted">{ins.correlation.note}</p>
          </Card>
          <Card className="fx-rise rounded-3xl p-5 sm:p-8" style={d(720)}>
            <SectionLabel>Good to know</SectionLabel>
            {ins.facts.length === 0 ? (
              <p className="mt-3 text-sm text-muted">Facts unlock as your history builds. The progress card shows what is next.</p>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {ins.facts.map((f) => (
                  <li key={f} className="py-3 text-[15px] leading-snug">{f}</li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        {/* How it fits together */}
        <Card className="fx-rise rounded-3xl p-5 sm:p-8" style={d(800)}>
          <SectionLabel>How it fits together</SectionLabel>
          <Connections
            rows={[
              {
                name: data.deviceLabel,
                feeds: "Sleep, steps, heart rate, HRV, active minutes, runs, via Google Health",
                state: context.connections.googleHealth.connected && !context.connections.googleHealth.error ? "on" : "off",
                detail: `Synced ${formatAgo(context.connections.googleHealth.syncedMinutesAgo)}`,
              },
              { name: "Hevy", feeds: "Gym sessions and lift trends", state: context.connections.hevy ? "on" : "off", detail: "Connected" },
              { name: "Google Calendar", feeds: "Planned sessions appear as events, linked to a task", state: context.connections.googleCalendar ? "on" : "off", detail: "Two-way sync" },
              { name: "Strava", feeds: "Runs, merged with your watch and preferred when both exist", state: "soon", detail: "Not set up yet" },
            ]}
          />
        </Card>
      </div>
    </div>
  );
}

/** Eight weeks, Monday first, one column per week. Olive is a gym day, caramel a run, split when both. */
function TrainingGrid({ grid }: { grid: Insights["grid"] }) {
  return (
    <div>
      <div className="grid grid-flow-col grid-rows-7 gap-1" role="img" aria-label="Training days over the last eight weeks">
        {grid.map((c, i) => (
          <span
            key={c.date}
            style={{ "--d": 350 + Math.floor(i / 7) * 70 + (i % 7) * 14 } as CSSProperties}
            title={`${c.date}${c.gym ? " · gym" : ""}${c.run ? " · run" : ""}`}
            className={cn(
              "fx-pop aspect-square rounded-[5px]",
              c.future ? "bg-transparent" : c.gym && c.run ? "bg-[linear-gradient(135deg,var(--success)_50%,var(--caramel)_50%)]" : c.gym ? "bg-success" : c.run ? "bg-caramel" : "bg-surface-sunken"
            )}
          />
        ))}
      </div>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-soft">
        <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-sm bg-success" />gym</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-sm bg-caramel" />run</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-sm bg-surface-sunken" />rest</span>
      </p>
    </div>
  );
}
