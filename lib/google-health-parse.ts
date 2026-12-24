/**
 * Pure converters from Google Health API (v4) responses to the shapes this app stores.
 * Field names and units follow https://developers.google.com/health/reference/rest/v4 .
 */

type GDate = { year: number; month: number; day: number };
type GTime = { hours?: number; minutes?: number; seconds?: number };
type GCivil = { date: GDate; time?: GTime };

export const pad2 = (n: number) => String(n).padStart(2, "0");
export const gdate = (d: GDate) => `${d.year}-${pad2(d.month)}-${pad2(d.day)}`;
const hhmm = (c: GCivil) => `${pad2(c.time?.hours ?? 0)}:${pad2(c.time?.minutes ?? 0)}`;
const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : null;
};

/* ---------- daily roll-ups (steps, active minutes) ---------- */

export interface RollupResponse {
  rollupDataPoints?: {
    civilStartTime: GCivil;
    steps?: { countSum?: string };
    activeMinutes?: { activeMinutesRollupByActivityLevel?: { activityLevel: string; activeMinutesSum?: string }[] };
  }[];
}

export function parseDailySteps(r: RollupResponse): { date: string; steps: number }[] {
  return (r.rollupDataPoints ?? []).flatMap((p) => {
    const steps = num(p.steps?.countSum);
    return steps == null ? [] : [{ date: gdate(p.civilStartTime.date), steps }];
  });
}

/** Active minutes = moderate + vigorous, the way the old Fitbit "fairly + very active" figure worked. Light activity is excluded. */
export function parseActiveMinutes(r: RollupResponse): { date: string; minutes: number }[] {
  return (r.rollupDataPoints ?? []).flatMap((p) => {
    const levels = p.activeMinutes?.activeMinutesRollupByActivityLevel;
    if (!levels) return [];
    const minutes = levels.filter((l) => l.activityLevel === "MODERATE" || l.activityLevel === "VIGOROUS").reduce((a, l) => a + (num(l.activeMinutesSum) ?? 0), 0);
    return [{ date: gdate(p.civilStartTime.date), minutes }];
  });
}

/* ---------- daily summaries ---------- */

export interface DataPointsResponse {
  dataPoints?: Record<string, unknown>[];
  nextPageToken?: string;
}

export function parseRestingHr(r: DataPointsResponse): { date: string; bpm: number }[] {
  return (r.dataPoints ?? []).flatMap((dp) => {
    const v = dp.dailyRestingHeartRate as { date?: GDate; beatsPerMinute?: string } | undefined;
    const bpm = num(v?.beatsPerMinute);
    return v?.date && bpm != null ? [{ date: gdate(v.date), bpm }] : [];
  });
}

export function parseHrv(r: DataPointsResponse): { date: string; ms: number }[] {
  return (r.dataPoints ?? []).flatMap((dp) => {
    const v = dp.dailyHeartRateVariability as { date?: GDate; averageHeartRateVariabilityMilliseconds?: number } | undefined;
    const ms = num(v?.averageHeartRateVariabilityMilliseconds);
    return v?.date && ms != null ? [{ date: gdate(v.date), ms: Math.round(ms * 10) / 10 }] : [];
  });
}

/* ---------- sleep ---------- */

type Stage = "awake" | "rem" | "light" | "deep";
const STAGE_MAP: Record<string, Stage> = { AWAKE: "awake", RESTLESS: "awake", REM: "rem", LIGHT: "light", ASLEEP: "light", DEEP: "deep" };

export interface ParsedSleep {
  /** The day you woke up, which is how the app files a night. */
  date: string;
  sleepMin: number;
  meta: { start: string; end: string; deepMin: number; remMin: number; lightMin: number; awakeMin: number; segments?: [Stage, number][] };
}

/** One entry per wake date. Naps are ignored when a main sleep exists; otherwise the longest session wins. */
export function parseSleep(r: DataPointsResponse): ParsedSleep[] {
  const byDate = new Map<string, { main: boolean; parsed: ParsedSleep }>();
  for (const dp of r.dataPoints ?? []) {
    const s = dp.sleep as
      | {
          interval?: { startTime?: string; endTime?: string; civilStartTime?: GCivil; civilEndTime?: GCivil };
          stages?: { startTime: string; endTime: string; type: string }[];
          metadata?: { mainSleep?: boolean };
          summary?: { minutesAsleep?: string; stagesSummary?: { type: string; minutes?: string }[] };
        }
      | undefined;
    const end = s?.interval?.civilEndTime;
    const start = s?.interval?.civilStartTime;
    const asleep = num(s?.summary?.minutesAsleep);
    if (!s || !end || !start || asleep == null || asleep <= 0) continue;

    const mins: Record<Stage, number> = { awake: 0, rem: 0, light: 0, deep: 0 };
    for (const st of s.summary?.stagesSummary ?? []) {
      const k = STAGE_MAP[st.type];
      if (k) mins[k] += num(st.minutes) ?? 0;
    }
    const segments: [Stage, number][] = [];
    for (const st of s.stages ?? []) {
      const k = STAGE_MAP[st.type];
      const dur = (Date.parse(st.endTime) - Date.parse(st.startTime)) / 60_000;
      if (k && dur > 0) {
        const last = segments[segments.length - 1];
        if (last && last[0] === k) last[1] += dur; // merge adjacent segments of the same stage
        else segments.push([k, Math.round(dur * 10) / 10]);
      }
    }
    const parsed: ParsedSleep = {
      date: gdate(end.date),
      sleepMin: asleep,
      meta: { start: hhmm(start), end: hhmm(end), deepMin: mins.deep, remMin: mins.rem, lightMin: mins.light, awakeMin: mins.awake, ...(segments.length ? { segments } : {}) },
    };
    const main = s.metadata?.mainSleep ?? false;
    const prev = byDate.get(parsed.date);
    if (!prev || (main && !prev.main) || (main === prev.main && parsed.sleepMin > prev.parsed.sleepMin)) byDate.set(parsed.date, { main, parsed });
  }
  return [...byDate.values()].map((v) => v.parsed);
}

/* ---------- runs ---------- */

const RUN_TYPES = new Set(["RUNNING", "TRAIL_RUN", "TREADMILL"]);

export interface ParsedRun {
  date: string;
  km: number;
  meta: { durationMin: number; avgHr?: number };
}

/** Several runs on one day are summed, because the app stores one run row per day. */
export function parseRuns(r: DataPointsResponse): ParsedRun[] {
  const byDate = new Map<string, { km: number; min: number; hrWeighted: number; hrMin: number }>();
  for (const dp of r.dataPoints ?? []) {
    const e = dp.exercise as
      | {
          exerciseType?: string;
          activeDuration?: string;
          interval?: { startTime?: string; endTime?: string; civilStartTime?: GCivil };
          metricsSummary?: { distanceMillimeters?: number; averageHeartRateBeatsPerMinute?: string };
        }
      | undefined;
    if (!e?.exerciseType || !RUN_TYPES.has(e.exerciseType) || !e.interval?.civilStartTime) continue;
    const mm = num(e.metricsSummary?.distanceMillimeters);
    if (mm == null || mm <= 0) continue;
    const dur = e.activeDuration ? num(e.activeDuration.replace(/s$/, "")) : null;
    const minutes = dur != null ? dur / 60 : e.interval.startTime && e.interval.endTime ? (Date.parse(e.interval.endTime) - Date.parse(e.interval.startTime)) / 60_000 : 0;
    const hr = num(e.metricsSummary?.averageHeartRateBeatsPerMinute);
    const key = gdate(e.interval.civilStartTime.date);
    const cur = byDate.get(key) ?? { km: 0, min: 0, hrWeighted: 0, hrMin: 0 };
    cur.km += mm / 1_000_000;
    cur.min += minutes;
    if (hr != null) {
      cur.hrWeighted += hr * minutes;
      cur.hrMin += minutes;
    }
    byDate.set(key, cur);
  }
  return [...byDate.entries()].map(([date, v]) => ({
    date,
    km: Math.round(v.km * 100) / 100,
    meta: { durationMin: Math.round(v.min), ...(v.hrMin > 0 ? { avgHr: Math.round(v.hrWeighted / v.hrMin) } : {}) },
  }));
}

/* ---------- body (smart scale weigh-ins synced into Fitbit) ---------- */

type SampleTime = { physicalTime?: string; civilTime?: GCivil };

/** Several weigh-ins on one day: the last one wins, since it is the newest reading. */
function latestPerDay(dataPoints: Record<string, unknown>[] | undefined, field: string, read: (v: Record<string, unknown>) => number | null): { date: string; value: number }[] {
  const byDay = new Map<string, { at: string; value: number }>();
  for (const dp of dataPoints ?? []) {
    const v = dp[field] as (Record<string, unknown> & { sampleTime?: SampleTime }) | undefined;
    const civil = v?.sampleTime?.civilTime;
    const value = v ? read(v) : null;
    if (!civil?.date || value == null) continue;
    const date = gdate(civil.date);
    const at = `${date}T${hhmm(civil)}`;
    const prev = byDay.get(date);
    if (!prev || at >= prev.at) byDay.set(date, { at, value });
  }
  return [...byDay.entries()].map(([date, { value }]) => ({ date, value }));
}

export function parseWeight(r: DataPointsResponse): { date: string; kg: number }[] {
  return latestPerDay(r.dataPoints, "weight", (v) => {
    const g = num(v.weightGrams);
    return g != null && g > 0 ? Math.round(g / 100) / 10 : null;
  }).map((p) => ({ date: p.date, kg: p.value }));
}

export function parseBodyFat(r: DataPointsResponse): { date: string; pct: number }[] {
  return latestPerDay(r.dataPoints, "bodyFat", (v) => {
    const pct = num(v.percentage);
    return pct != null && pct > 0 && pct <= 100 ? Math.round(pct * 10) / 10 : null;
  }).map((p) => ({ date: p.date, pct: p.value }));
}
