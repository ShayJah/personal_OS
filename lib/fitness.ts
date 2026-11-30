import "server-only";
import { prisma } from "@/lib/db";
import { userToday } from "@/lib/user/preferences";
import { listWorkouts } from "@/lib/workouts";
import {
  DEFAULT_GOALS,
  METRIC_KINDS,
  type FitnessData,
  type FitnessDay,
} from "@/lib/fitness-types";

const DAY_MS = 86_400_000;
const WEARABLE_SOURCE = "fitbit";

/**
 * Last `days` days of wearable metrics (Metric rows with source "fitbit"), plus recent Hevy workouts.
 * The Fitbit/Google sync job only has to upsert Metric rows; this page reads whatever is there.
 */
export async function getFitnessData(userId: string, days = 14): Promise<FitnessData> {
  const today = await userToday(userId);
  const since = new Date(today.getTime() - (days - 1) * DAY_MS);

  const [metrics, workouts, latest] = await Promise.all([
    prisma.metric.findMany({
      where: { userId, source: WEARABLE_SOURCE, date: { gte: since } },
      select: { kind: true, value: true, date: true },
    }),
    listWorkouts(userId, 5),
    prisma.metric.findFirst({
      where: { userId, source: WEARABLE_SOURCE },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    }),
  ]);

  const byDay = new Map<string, Map<string, number>>();
  for (const m of metrics) {
    const key = m.date.toISOString().slice(0, 10);
    if (!byDay.has(key)) byDay.set(key, new Map());
    byDay.get(key)!.set(m.kind, Number(m.value));
  }

  const series: FitnessDay[] = [];
  for (let i = 0; i < days; i++) {
    const date = new Date(since.getTime() + i * DAY_MS).toISOString().slice(0, 10);
    const row = byDay.get(date);
    series.push({
      date,
      steps: row?.get(METRIC_KINDS.steps) ?? null,
      sleepMin: row?.get(METRIC_KINDS.sleepMin) ?? null,
      restingHr: row?.get(METRIC_KINDS.restingHr) ?? null,
      activeMin: row?.get(METRIC_KINDS.activeMin) ?? null,
      calories: row?.get(METRIC_KINDS.calories) ?? null,
    });
  }

  return {
    days: series,
    goals: DEFAULT_GOALS,
    workouts: workouts.map((w) => ({
      id: w.id,
      title: w.title ?? "Workout",
      startAt: w.startAt.toISOString(),
      durationMin: Math.round((w.endAt.getTime() - w.startAt.getTime()) / 60_000),
      volumeKg: Math.round(w.volumeKg),
      exerciseCount: w.exercises.length,
    })),
    lastSync: latest?.createdAt.toISOString() ?? null,
    deviceLabel: "Fitbit Air",
  };
}
