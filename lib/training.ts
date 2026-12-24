import "server-only";
import { prisma } from "@/lib/db";
import { isConnected as isHevyConnected } from "@/lib/hevy";
import { isConnected as isGoogleCalendarConnected } from "@/lib/google-calendar";
import { getConnection as getHealthConnection } from "@/lib/google-health";
import { createEvent, listEventsForRange, startOfWeek, addDays } from "@/lib/calendar";
import { createTask } from "@/lib/tasks";
import { getUserPreferences, userToday } from "@/lib/user/preferences";
import { METRIC_KINDS, workoutKind, type PlannedSession, type SessionKind } from "@/lib/fitness-types";

/** Wearable sources whose run and sleep rows count. Strava rows (source "strava") appear here with no other change. */
export const RUN_SOURCES = ["fitbit", "strava"] as const;

export interface DayTraining {
  gym: { title: string; durationMin: number; volumeKg: number }[];
  run: { km: number; durationMin: number } | null;
  sleepMin: number | null;
}

/** What actually happened on each day in [start, end), keyed YYYY-MM-DD. Real data only, never sample data. */
export async function getTrainingForRange(userId: string, start: Date, end: Date): Promise<Record<string, DayTraining>> {
  const [workouts, metrics] = await Promise.all([
    prisma.workout.findMany({ where: { userId, startAt: { gte: start, lt: end } }, orderBy: { startAt: "asc" } }),
    prisma.metric.findMany({
      where: { userId, source: { in: [...RUN_SOURCES] }, kind: { in: [METRIC_KINDS.runKm, METRIC_KINDS.sleepMin] }, date: { gte: start, lt: end } },
      select: { kind: true, value: true, date: true, meta: true, source: true },
    }),
  ]);

  const out: Record<string, DayTraining> = {};
  const day = (key: string) => (out[key] ??= { gym: [], run: null, sleepMin: null });

  for (const w of workouts) {
    day(w.startAt.toISOString().slice(0, 10)).gym.push({
      title: w.title ?? "Workout",
      durationMin: Math.round((w.endAt.getTime() - w.startAt.getTime()) / 60_000),
      volumeKg: Math.round(Number(w.volumeKg)),
    });
  }
  for (const m of metrics) {
    const d = day(m.date.toISOString().slice(0, 10));
    if (m.kind === METRIC_KINDS.sleepMin) d.sleepMin = Number(m.value);
    else {
      const meta = (m.meta ?? {}) as { durationMin?: number };
      const km = Number(m.value);
      // A Strava run wins over the watch's own detection of the same day.
      if (km > 0 && (!d.run || m.source === "strava")) d.run = { km, durationMin: meta.durationMin ?? 0 };
    }
  }
  return out;
}

export interface FitnessContext {
  planned: PlannedSession[];
  timezone: string;
  connections: { hevy: boolean; googleCalendar: boolean; googleHealth: { connected: boolean; error: string | null; syncedMinutesAgo: number | null } };
}

/** Calendar events this week and next that are tagged gym or run, plus which integrations are connected. */
export async function getFitnessContext(userId: string): Promise<FitnessContext> {
  const today = await userToday(userId);
  const weekStart = startOfWeek(today);
  const [events, prefs, hevy, google, health] = await Promise.all([
    listEventsForRange(userId, weekStart, addDays(weekStart, 14)),
    getUserPreferences(userId),
    isHevyConnected(userId),
    isGoogleCalendarConnected(userId),
    getHealthConnection(userId),
  ]);

  const planned: PlannedSession[] = [];
  for (const e of events) {
    const kind = workoutKind(e.title);
    if (!kind) continue;
    planned.push({
      id: e.id,
      kind,
      title: e.title,
      date: e.startAt.toISOString().slice(0, 10),
      startAt: e.startAt.toISOString(),
      endAt: e.endAt.toISOString(),
      taskId: e.taskId,
    });
  }
  return { planned, timezone: prefs.timezone, connections: { hevy, googleCalendar: google, googleHealth: { connected: Boolean(health), error: health?.lastError ?? null, syncedMinutesAgo: health?.syncedMinutesAgo ?? null } } };
}

export interface PlanSessionInput {
  kind: SessionKind;
  label: string;
  /** YYYY-MM-DD */
  date: string;
  /** Minutes after 00:00 UTC */
  startMin: number;
  durationMin: number;
}

/** Puts a session on the calendar (and Google Calendar when connected) with a linked task due that day. */
export async function planSession(userId: string, input: PlanSessionInput) {
  const title = `${input.kind === "gym" ? "Gym" : "Run"} · ${input.label}`;
  const startAt = new Date(`${input.date}T00:00:00.000Z`);
  startAt.setUTCMinutes(input.startMin);
  const endAt = new Date(startAt.getTime() + input.durationMin * 60_000);

  const task = await createTask(userId, { title, dueDate: new Date(`${input.date}T00:00:00.000Z`), tags: ["fitness"] });
  const event = await createEvent(userId, {
    title,
    description: "Planned from Fitness. Mark the linked task done when you finish.",
    startAt,
    endAt,
    taskId: task.id,
  });
  return { task, event };
}
