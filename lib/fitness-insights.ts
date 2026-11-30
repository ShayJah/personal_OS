import {
  formatClock,
  formatPace,
  formatSleep,
  type FitnessData,
  type FitnessDay,
  type FitnessWorkout,
} from "@/lib/fitness-types";

/* ---------- small stats helpers ---------- */

export function mean(xs: number[]): number | null {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}

/** Sample standard deviation. */
export function sd(xs: number[]): number | null {
  if (xs.length < 2) return null;
  const m = mean(xs)!;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1));
}

export function pearson(xs: number[], ys: number[]): number | null {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return null;
  const mx = mean(xs)!;
  const my = mean(ys)!;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
}

/** Least-squares slope of y on x. */
export function slope(xs: number[], ys: number[]): number | null {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return null;
  const mx = mean(xs)!;
  const my = mean(ys)!;
  let sxy = 0;
  let sxx = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
  }
  return sxx ? sxy / sxx : null;
}

const nums = (xs: (number | null | undefined)[]): number[] => xs.filter((x): x is number => x != null);
const DAY_MS = 86_400_000;
const dayDiff = (a: string, b: string) => Math.round((Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / DAY_MS);
const ymd = (iso: string) => iso.slice(0, 10);

/* ---------- result shapes ---------- */

export interface Baseline {
  value: number;
  mean: number;
  sd: number;
  /** Standard deviations from your own recent norm. */
  z: number;
  n: number;
}

export type RecoveryState = "primed" | "steady" | "strained" | "unknown";

export interface LiftTrend {
  name: string;
  sessions: number;
  latestE1rm: number;
  latestSet: string;
  deltaKg: number;
  isPr: boolean;
  series: number[];
}

export interface Insights {
  headline: string;
  summary: string;
  facts: string[];
  sleep: {
    lastMin: number | null;
    avg7: number | null;
    avg30: number | null;
    deltaVsAvgMin: number | null;
    debt7Min: number;
    nightsLogged7: number;
    bedtimeSdMin: number | null;
    regularity: "very regular" | "fairly regular" | "irregular" | null;
    avgBedMin: number | null;
    avgWakeMin: number | null;
    stagePct: { deep: number; rem: number; light: number; awake: number } | null;
    best: { date: string; min: number } | null;
  };
  recovery: { state: RecoveryState; hrv: Baseline | null; rhr: Baseline | null };
  gym: {
    sessions7: number;
    perWeekAvg: number | null;
    volume7: number;
    volumeDeltaPct: number | null;
    daysSinceLast: number | null;
    lifts: LiftTrend[];
  };
  running: {
    km7: number;
    kmPrev7: number;
    longestKm30: number | null;
    paceMinPerKm: number | null;
    recent: { date: string; km: number; pace: number; avgHr: number | null }[];
  };
  steps: { today: number | null; avg7: number | null; avg30: number | null; streak: number; best: { date: string; steps: number } | null; atGoal7: number };
  correlation: { r: number | null; n: number; bpmPerHour: number | null; points: { sleepMin: number; rhr: number }[]; note: string };
  /** Eight weeks ending with the current week, Monday first. */
  grid: { date: string; gym: boolean; run: boolean; future: boolean }[];
}

/* ---------- pieces ---------- */

function baseline(days: FitnessDay[], pick: (d: FitnessDay) => number | null): Baseline | null {
  const todayIdx = days.length - 1;
  let idx = todayIdx;
  while (idx >= 0 && pick(days[idx]) == null) idx--;
  if (idx < 0 || todayIdx - idx > 2) return null;
  const prior = nums(days.slice(Math.max(0, idx - 28), idx).map(pick));
  const m = mean(prior);
  const s = sd(prior);
  if (m == null || s == null || prior.length < 5) return null;
  const spread = Math.max(s, 0.5);
  const value = pick(days[idx])!;
  return { value, mean: m, sd: spread, z: (value - m) / spread, n: prior.length };
}

const epley = (s: { weightKg: number; reps: number }) => (s.reps <= 1 ? s.weightKg : s.weightKg * (1 + s.reps / 30));

function liftTrends(workouts: FitnessWorkout[], today: string): LiftTrend[] {
  const byLift = new Map<string, { date: string; e1rm: number; set: string }[]>();
  for (const w of [...workouts].reverse()) {
    if (dayDiff(today, ymd(w.startAt)) > 56) continue;
    for (const ex of w.exercises) {
      const sets = ex.sets.filter((s) => s.weightKg > 0 && s.reps > 0 && s.reps <= 12);
      if (!sets.length) continue;
      const best = sets.reduce((a, b) => (epley(b) > epley(a) ? b : a));
      const arr = byLift.get(ex.name) ?? [];
      arr.push({ date: ymd(w.startAt), e1rm: epley(best), set: `${best.weightKg} kg × ${best.reps}` });
      byLift.set(ex.name, arr);
    }
  }
  return [...byLift.entries()]
    .filter(([, v]) => v.length >= 2)
    .map(([name, v]) => {
      const latest = v[v.length - 1];
      const priorMax = Math.max(...v.slice(0, -1).map((x) => x.e1rm));
      return {
        name,
        sessions: v.length,
        latestE1rm: Math.round(latest.e1rm),
        latestSet: latest.set,
        deltaKg: Math.round(latest.e1rm - v[0].e1rm),
        isPr: latest.e1rm > priorMax + 0.4,
        series: v.map((x) => x.e1rm),
      };
    })
    .sort((a, b) => b.sessions - a.sessions || b.latestE1rm - a.latestE1rm)
    .slice(0, 4);
}

/* ---------- main ---------- */

export function computeInsights(data: FitnessData): Insights {
  const days = data.days;
  const today = days[days.length - 1].date;
  const last7 = days.slice(-7);
  const goal = data.goals.sleepMin;

  /* sleep */
  const sleepDays = days.filter((d) => d.sleepMin != null);
  const lastSleepDay = [...days].reverse().find((d) => d.sleepMin != null && dayDiff(today, d.date) <= 1) ?? null;
  const sleeps7 = nums(last7.map((d) => d.sleepMin));
  const sleeps30 = nums(days.map((d) => d.sleepMin));
  const avg7 = mean(sleeps7);
  const avg30 = mean(sleeps30);
  const lastMin = lastSleepDay?.sleepMin ?? null;
  const debt7Min = Math.round(sleeps7.reduce((a, s) => a + Math.max(0, goal - s), 0));
  const beds = nums(days.slice(-14).map((d) => d.sleep?.bedMin));
  const wakes = nums(days.slice(-14).map((d) => d.sleep?.wakeMin));
  const bedSd = sd(beds);
  const regularity = bedSd == null ? null : bedSd <= 30 ? "very regular" : bedSd <= 60 ? "fairly regular" : "irregular";
  const ld = lastSleepDay?.sleep ?? null;
  const asleep = ld ? ld.deepMin + ld.remMin + ld.lightMin : 0;
  const inBed = ld ? asleep + ld.awakeMin : 0;
  const stagePct =
    ld && inBed > 0
      ? {
          deep: Math.round((ld.deepMin / inBed) * 100),
          rem: Math.round((ld.remMin / inBed) * 100),
          light: Math.round((ld.lightMin / inBed) * 100),
          awake: Math.round((ld.awakeMin / inBed) * 100),
        }
      : null;
  const bestNight = sleepDays.length
    ? sleepDays.reduce((a, b) => (b.sleepMin! > a.sleepMin! ? b : a))
    : null;

  /* recovery */
  const hrv = baseline(days, (d) => d.hrv);
  const rhr = baseline(days, (d) => d.restingHr);
  let state: RecoveryState = "unknown";
  if (hrv || rhr) {
    const c = (hrv?.z ?? 0) - (rhr?.z ?? 0);
    state = c >= 0.75 ? "primed" : c <= -0.75 ? "strained" : "steady";
  }

  /* gym */
  const sessions = data.workouts.map((w) => ({ w, d: ymd(w.startAt) }));
  const within = (from: number, to: number) => sessions.filter((s) => { const k = dayDiff(today, s.d); return k >= from && k < to; });
  const wk = within(0, 7);
  const prior28 = within(7, 35);
  const volume7 = wk.reduce((a, s) => a + s.w.volumeKg, 0);
  const volAvg = prior28.length ? prior28.reduce((a, s) => a + s.w.volumeKg, 0) / 4 : null;
  const lastSession = sessions.length ? Math.min(...sessions.map((s) => dayDiff(today, s.d))) : null;

  /* running */
  const runs = days.filter((d) => d.run && d.run.km > 0).map((d) => ({ date: d.date, ...d.run! }));
  const km7 = runs.filter((r) => dayDiff(today, r.date) < 7).reduce((a, r) => a + r.km, 0);
  const kmPrev7 = runs.filter((r) => { const k = dayDiff(today, r.date); return k >= 7 && k < 14; }).reduce((a, r) => a + r.km, 0);
  const totalKm = runs.reduce((a, r) => a + r.km, 0);
  const totalMin = runs.reduce((a, r) => a + r.durationMin, 0);

  /* steps */
  const steps7 = nums(last7.map((d) => d.steps));
  const stepGoal = data.goals.steps;
  let streak = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    const s = days[i].steps;
    if (s != null && s >= stepGoal) streak++;
    else if (i === days.length - 1) continue;
    else break;
  }
  const bestSteps = days.filter((d) => d.steps != null).reduce<{ date: string; steps: number } | null>(
    (a, d) => (!a || d.steps! > a.steps ? { date: d.date, steps: d.steps! } : a),
    null
  );

  /* sleep -> resting HR. Fitbit files a night under the day you wake up, and that day's resting HR is the one it affects. */
  const points: { sleepMin: number; rhr: number }[] = [];
  for (let i = 0; i < days.length; i++) {
    const s = days[i].sleepMin;
    const r = days[i].restingHr;
    if (s != null && r != null) points.push({ sleepMin: s, rhr: r });
  }
  const r = pearson(points.map((p) => p.sleepMin), points.map((p) => p.rhr));
  const slp = slope(points.map((p) => p.sleepMin), points.map((p) => p.rhr));
  const bpmPerHour = slp == null ? null : slp * 60;
  let corrNote = `Needs about 8 nights of paired sleep and heart rate to find a pattern. You have ${points.length}.`;
  if (points.length >= 8 && r != null && bpmPerHour != null) {
    const strength = Math.abs(r) >= 0.6 ? "clearly" : Math.abs(r) >= 0.3 ? "somewhat" : null;
    corrNote = strength
      ? `Each extra hour of sleep goes with a resting heart rate about ${Math.abs(bpmPerHour).toFixed(1)} bpm ${bpmPerHour < 0 ? "lower" : "higher"} that day. The link is ${strength} there across ${points.length} nights (r = ${r.toFixed(2)}).`
      : `No clear link between sleep length and that day's resting heart rate across ${points.length} nights (r = ${r.toFixed(2)}).`;
  }

  /* training grid: 8 weeks, Monday first, ending with this week */
  const t = new Date(`${today}T00:00:00Z`);
  const mondayOffset = (t.getUTCDay() + 6) % 7;
  const start = new Date(t.getTime() - (mondayOffset + 49) * DAY_MS);
  const gymDates = new Set(sessions.map((s) => s.d));
  const runDates = new Set(runs.map((x) => x.date));
  const grid = Array.from({ length: 56 }, (_, i) => {
    const date = new Date(start.getTime() + i * DAY_MS).toISOString().slice(0, 10);
    return { date, gym: gymDates.has(date), run: runDates.has(date), future: date > today };
  });

  const lifts = liftTrends(data.workouts, today);

  /* narrative */
  const debtH = (debt7Min / 60).toFixed(1).replace(/\.0$/, "");
  let headline: string;
  if (state === "strained" && debt7Min >= 90) headline = "Under-slept and running hot. Keep today easy.";
  else if (state === "strained") headline = "Recovery is down against your own baseline. Go lighter today.";
  else if (state === "primed") headline = "You're well recovered. A good day to train hard.";
  else if (state === "steady" && debt7Min >= 120) headline = `Recovery is steady, but you're ${debtH} hours short on sleep this week.`;
  else if (state === "steady") headline = "Steady. Nothing is out of range today.";
  else headline = "Still learning your baseline. A few more days of data will sharpen this.";

  const parts: string[] = [];
  if (lastMin != null && avg30 != null) {
    const d = Math.round(lastMin - avg30);
    parts.push(`You slept ${formatSleep(lastMin)}, ${Math.abs(d) < 5 ? "right at" : `${Math.abs(d)} min ${d > 0 ? "above" : "below"}`} your 30-day average.`);
  }
  if (rhr) parts.push(`Resting heart rate is ${Math.round(rhr.value)} bpm against a norm of ${Math.round(rhr.mean)}.`);
  if (hrv) parts.push(`HRV is ${Math.round(hrv.value)} ms against ${Math.round(hrv.mean)}.`);
  if (lastSession != null) parts.push(lastSession === 0 ? "You trained today." : `Your last gym session was ${lastSession} day${lastSession === 1 ? "" : "s"} ago.`);

  const facts: string[] = [];
  if (bedSd != null && regularity) facts.push(`Your bedtime drifts by about ${Math.round(bedSd)} min night to night, which is ${regularity}.`);
  if (debt7Min > 0 && sleeps7.length >= 4) facts.push(`You're ${formatSleep(debt7Min)} under your ${formatSleep(goal)} target over the last ${sleeps7.length} nights.`);
  const pr = lifts.find((l) => l.isPr);
  if (pr) facts.push(`New estimated 1RM on ${pr.name}: ${pr.latestE1rm} kg.`);
  if (wk.length) facts.push(`${wk.length} gym session${wk.length === 1 ? "" : "s"} this week${volAvg ? `, volume ${Math.abs(Math.round(((volume7 / volAvg) - 1) * 100))}% ${volume7 >= volAvg ? "above" : "below"} your 4-week average` : ""}.`);
  if (km7 > 0) facts.push(`${km7.toFixed(1)} km run this week${kmPrev7 > 0 ? `, ${Math.abs(km7 - kmPrev7).toFixed(1)} km ${km7 >= kmPrev7 ? "more" : "less"} than last week` : ""}.`);
  if (steps7.length) facts.push(`You hit ${stepGoal.toLocaleString("en-US")} steps on ${last7.filter((d) => (d.steps ?? 0) >= stepGoal).length} of the last 7 days.`);
  if (bestNight) facts.push(`Best night of the last ${days.length} days: ${formatSleep(bestNight.sleepMin)}.`);
  if (ld && inBed > 0 && stagePct) facts.push(`Last night ${stagePct.deep}% deep and ${stagePct.rem}% REM sleep, and you were bedded down at ${formatClock(ld.bedMin)}.`);

  return {
    headline,
    summary: parts.join(" "),
    facts: facts.slice(0, 6),
    sleep: {
      lastMin,
      avg7,
      avg30,
      deltaVsAvgMin: lastMin != null && avg30 != null ? Math.round(lastMin - avg30) : null,
      debt7Min,
      nightsLogged7: sleeps7.length,
      bedtimeSdMin: bedSd,
      regularity,
      avgBedMin: mean(beds),
      avgWakeMin: mean(wakes),
      stagePct,
      best: bestNight ? { date: bestNight.date, min: bestNight.sleepMin! } : null,
    },
    recovery: { state, hrv, rhr },
    gym: {
      sessions7: wk.length,
      perWeekAvg: prior28.length ? prior28.length / 4 : null,
      volume7,
      volumeDeltaPct: volAvg ? Math.round((volume7 / volAvg - 1) * 100) : null,
      daysSinceLast: lastSession,
      lifts,
    },
    running: {
      km7,
      kmPrev7,
      longestKm30: runs.length ? Math.max(...runs.map((x) => x.km)) : null,
      paceMinPerKm: totalKm > 0 ? totalMin / totalKm : null,
      recent: runs.slice(-4).reverse().map((x) => ({ date: x.date, km: x.km, pace: x.durationMin / x.km, avgHr: x.avgHr })),
    },
    steps: {
      today: days[days.length - 1].steps,
      avg7: mean(steps7),
      avg30: mean(nums(days.map((d) => d.steps))),
      streak,
      best: bestSteps,
      atGoal7: last7.filter((d) => (d.steps ?? 0) >= stepGoal).length,
    },
    correlation: { r, n: points.length, bpmPerHour, points, note: corrNote },
    grid,
  };
}

export { formatPace };
