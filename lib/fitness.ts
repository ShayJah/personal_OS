import "server-only";
import { prisma } from "@/lib/db";
import { userToday } from "@/lib/user/preferences";
import { listWorkouts } from "@/lib/workouts";
import { buildDemoFitness } from "@/lib/fitness-demo";
import { getConnection } from "@/lib/google-health";
import {
  DEFAULT_GOALS,
  METRIC_KINDS,
  type FitnessData,
  type FitnessDay,
  type RunSummary,
  type SleepDetail,
  type SleepStage,
} from "@/lib/fitness-types";

const DAY_MS = 86_400_000;
const WEARABLE_SOURCE = "fitbit";
/** Metric sources that feed this page. Runs from Strava (source "strava") are merged with the watch, Strava preferred. */
const SOURCES = [WEARABLE_SOURCE, "strava"];
const WINDOW_DAYS = 30;

/** "23:12" -> minutes after 18:00 (so 23:12 -> 312, 06:58 -> 778). */
function clockToScale(hhmm: unknown): number | null {
  if (typeof hhmm !== "string") return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (!m) return null;
  return (Number(m[1]) * 60 + Number(m[2]) - 18 * 60 + 1440) % 1440;
}

const STAGES: SleepStage[] = ["awake", "rem", "light", "deep"];

/** Sleep rows carry detail in Metric.meta: { start, end, deepMin, remMin, lightMin, awakeMin, segments? }. */
function parseSleep(meta: unknown): SleepDetail | null {
  if (!meta || typeof meta !== "object") return null;
  const m = meta as Record<string, unknown>;
  const bed = clockToScale(m.start);
  const wake = clockToScale(m.end);
  if (bed == null || wake == null || wake <= bed) return null;
  const n = (k: string) => (typeof m[k] === "number" ? (m[k] as number) : 0);
  const segments = Array.isArray(m.segments)
    ? (m.segments as unknown[]).flatMap((s): [SleepStage, number][] =>
        Array.isArray(s) && STAGES.includes(s[0] as SleepStage) && typeof s[1] === "number"
          ? [[s[0] as SleepStage, s[1]]]
          : []
      )
    : null;
  return {
    bedMin: bed,
    wakeMin: wake,
    deepMin: n("deepMin"),
    remMin: n("remMin"),
    lightMin: n("lightMin"),
    awakeMin: n("awakeMin"),
    segments: segments && segments.length ? segments : null,
  };
}

/** Run rows: value is km, meta is { durationMin, avgHr? }. */
function parseRun(km: number, meta: unknown): RunSummary | null {
  if (!meta || typeof meta !== "object" || km <= 0) return null;
  const m = meta as Record<string, unknown>;
  if (typeof m.durationMin !== "number") return null;
  return { km, durationMin: m.durationMin, avgHr: typeof m.avgHr === "number" ? m.avgHr : null };
}

/**
 * Last 30 days of wearable metrics (Metric rows with source "fitbit") plus Hevy workouts.
 * The sync job only has to upsert Metric rows; with none present this returns example data, flagged isSample.
 */
export async function getFitnessData(userId: string): Promise<FitnessData> {
  const today = await userToday(userId);
  const since = new Date(today.getTime() - (WINDOW_DAYS - 1) * DAY_MS);

  const [metrics, workouts, latest, connection] = await Promise.all([
    prisma.metric.findMany({
      where: { userId, source: { in: SOURCES }, date: { gte: since } },
      select: { kind: true, value: true, date: true, meta: true, source: true },
    }),
    listWorkouts(userId, 40),
    prisma.metric.findFirst({
      where: { userId, source: WEARABLE_SOURCE },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    }),
    getConnection(userId),
  ]);

  // Example numbers only for people who have not connected a device. Once connected, empty means empty.
  if (metrics.length === 0 && !connection) return buildDemoFitness(today, WINDOW_DAYS);

  const byDay = new Map<string, Map<string, { value: number; meta: unknown }>>();
  for (const m of metrics) {
    const key = m.date.toISOString().slice(0, 10);
    if (!byDay.has(key)) byDay.set(key, new Map());
    const row = byDay.get(key)!;
    // Strava is the better source for runs; everything else comes from the wearable.
    if (m.source === "strava" && m.kind !== METRIC_KINDS.runKm) continue;
    if (m.source !== "strava" && m.kind === METRIC_KINDS.runKm && row.get(m.kind)) continue;
    row.set(m.kind, { value: Number(m.value), meta: m.meta });
  }

  const days: FitnessDay[] = [];
  for (let i = 0; i < WINDOW_DAYS; i++) {
    const date = new Date(since.getTime() + i * DAY_MS).toISOString().slice(0, 10);
    const row = byDay.get(date);
    const get = (k: string) => row?.get(k)?.value ?? null;
    const sleepRow = row?.get(METRIC_KINDS.sleepMin);
    const runRow = row?.get(METRIC_KINDS.runKm);
    days.push({
      date,
      steps: get(METRIC_KINDS.steps),
      sleepMin: sleepRow?.value ?? null,
      sleep: sleepRow ? parseSleep(sleepRow.meta) : null,
      restingHr: get(METRIC_KINDS.restingHr),
      hrv: get(METRIC_KINDS.hrv),
      activeMin: get(METRIC_KINDS.activeMin),
      calories: get(METRIC_KINDS.calories),
      run: runRow ? parseRun(runRow.value, runRow.meta) : null,
    });
  }

  return {
    days,
    goals: DEFAULT_GOALS,
    workouts: workouts.map((w) => ({
      id: w.id,
      title: w.title ?? "Workout",
      startAt: w.startAt.toISOString(),
      durationMin: Math.round((w.endAt.getTime() - w.startAt.getTime()) / 60_000),
      volumeKg: Math.round(w.volumeKg),
      exercises: w.exercises,
    })),
    syncedMinutesAgo: connection?.syncedMinutesAgo ?? (latest ? Math.round((Date.now() - latest.createdAt.getTime()) / 60_000) : null),
    deviceLabel: "Fitbit Air",
    isSample: false,
  };
}
