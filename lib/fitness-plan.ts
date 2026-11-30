import type { Insights } from "@/lib/fitness-insights";
import type { FitnessData, PlannedSession, SessionKind } from "@/lib/fitness-types";

export interface Suggestion {
  kind: SessionKind;
  /** Title after the "Gym · " / "Run · " prefix. */
  label: string;
  /** Minutes after 00:00 UTC, so the same instant-of-day lands in the user's own timezone. */
  startMin: number;
  durationMin: number;
  note: string | null;
}

export interface PlanDay {
  date: string;
  isToday: boolean;
  isPast: boolean;
  done: { kind: SessionKind; label: string }[];
  planned: PlannedSession[];
  suggestions: Suggestion[];
}

/** UTC minutes-of-day for a local clock time (minutes after midnight) on `date` in `timeZone`. */
export function localToUtcMin(date: string, localMin: number, timeZone: string): number {
  const probe = new Date(`${date}T12:00:00Z`);
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(probe);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  const offsetMin = Math.round((asUtc - probe.getTime()) / 60_000); // local minus UTC
  return (((localMin - offsetMin) % 1440) + 1440) % 1440;
}

const ymd = (iso: string) => iso.slice(0, 10);
const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

/** Most common title that followed `current` in your history; falls back to the oldest recent title. */
function nextTitle(chronological: string[], current: string | null): string | null {
  if (!chronological.length) return null;
  if (current) {
    const counts = new Map<string, number>();
    for (let i = 0; i < chronological.length - 1; i++) {
      if (chronological[i] === current) counts.set(chronological[i + 1], (counts.get(chronological[i + 1]) ?? 0) + 1);
    }
    const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    if (best) return best[0];
  }
  return chronological[Math.max(0, chronological.length - 3)];
}

/**
 * This calendar week, Monday first: what you finished, what is already on your calendar, and what your own
 * habits suggest for the days still to come. Pure, so it can be tested and reused.
 */
export function buildWeekPlan(data: FitnessData, ins: Insights, planned: PlannedSession[], timeZone = "UTC"): PlanDay[] {
  const today = data.days[data.days.length - 1].date;
  const week = ins.grid.slice(-7);

  const gymHistory = [...data.workouts].reverse(); // chronological
  const gymWeekdays = new Map<number, number>();
  for (const w of gymHistory) gymWeekdays.set(weekday(ymd(w.startAt)), (gymWeekdays.get(weekday(ymd(w.startAt))) ?? 0) + 1);
  const runs = data.days.filter((d) => d.run && d.run.km > 0);
  const runWeekdays = new Map<number, number>();
  for (const d of runs) runWeekdays.set(weekday(d.date), (runWeekdays.get(weekday(d.date)) ?? 0) + 1);

  const gymStart = median(gymHistory.map((w) => new Date(w.startAt).getUTCHours() * 60 + new Date(w.startAt).getUTCMinutes())) ?? 17 * 60;
  const gymDuration = Math.round(median(gymHistory.map((w) => w.durationMin)) ?? 60);
  const runKm = median(runs.map((d) => d.run!.km));
  const runDuration = Math.round(median(runs.map((d) => d.run!.durationMin)) ?? 45);
  const titles = gymHistory.slice(-8).map((w) => w.title);
  let lastGym: string | null = titles.length ? titles[titles.length - 1] : null;

  return week.map((cell) => {
    const dow = weekday(cell.date);
    const isToday = cell.date === today;
    const isPast = cell.date < today;
    const done: PlanDay["done"] = [];
    if (cell.gym) {
      const w = data.workouts.find((x) => ymd(x.startAt) === cell.date);
      done.push({ kind: "gym", label: w ? `${w.title} · ${w.durationMin} min` : "Session logged" });
    }
    if (cell.run) {
      const r = data.days.find((x) => x.date === cell.date)?.run;
      done.push({ kind: "run", label: r ? `${r.km.toFixed(1)} km` : "Run logged" });
    }
    const dayPlanned = planned.filter((p) => p.date === cell.date);
    const suggestions: Suggestion[] = [];

    if (!isPast) {
      const hasGym = cell.gym || dayPlanned.some((p) => p.kind === "gym");
      const hasRun = cell.run || dayPlanned.some((p) => p.kind === "run");
      const strained = ins.recovery.state === "strained" && isToday;
      if (!hasGym && (gymWeekdays.get(dow) ?? 0) >= 3) {
        const label = nextTitle(titles, lastGym);
        if (label) {
          lastGym = label;
          suggestions.push({
            kind: "gym",
            label,
            startMin: Math.round(gymStart),
            durationMin: gymDuration,
            note: strained ? "Recovery is low today. Consider keeping it light." : null,
          });
        }
      }
      if (!hasRun && (runWeekdays.get(dow) ?? 0) >= 2) {
        suggestions.push({
          kind: "run",
          label: runKm ? `~${Math.round(runKm)} km` : "easy run",
          startMin: localToUtcMin(cell.date, 7 * 60, timeZone),
          durationMin: runDuration,
          note: strained ? "Recovery is low today. An easy pace fits best." : null,
        });
      }
    }
    return { date: cell.date, isToday, isPast, done, planned: dayPlanned, suggestions };
  });
}

/** Ring fill targets, as 0..1+ fractions. */
export function ringFractions(data: FitnessData, ins: Insights) {
  const today = data.days[data.days.length - 1];
  const gymTarget = Math.max(3, Math.round(ins.gym.perWeekAvg ?? 3));
  return {
    gymTarget,
    sleep: ins.sleep.lastMin != null ? ins.sleep.lastMin / data.goals.sleepMin : 0,
    gym: ins.gym.sessions7 / gymTarget,
    steps: today.steps != null ? today.steps / data.goals.steps : 0,
    active: today.activeMin != null ? today.activeMin / data.goals.activeMin : 0,
  };
}
