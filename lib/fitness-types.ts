/** Plain data shapes for the fitness page and dashboard card. Safe to import from client or server. */

export type SleepStage = "awake" | "rem" | "light" | "deep";

export interface SleepDetail {
  /** Bedtime and wake time as minutes after 18:00, so a night that crosses midnight stays one continuous range. */
  bedMin: number;
  wakeMin: number;
  deepMin: number;
  remMin: number;
  lightMin: number;
  awakeMin: number;
  /** Ordered stage blocks for the night, when the device provides them. */
  segments: [SleepStage, number][] | null;
}

export interface RunSummary {
  km: number;
  durationMin: number;
  avgHr: number | null;
}

export interface FitnessDay {
  /** YYYY-MM-DD */
  date: string;
  steps: number | null;
  sleepMin: number | null;
  sleep: SleepDetail | null;
  restingHr: number | null;
  hrv: number | null;
  activeMin: number | null;
  calories: number | null;
  run: RunSummary | null;
}

export interface FitnessSet {
  weightKg: number;
  reps: number;
}

export interface FitnessWorkout {
  id: string;
  title: string;
  startAt: string;
  durationMin: number;
  volumeKg: number;
  exercises: { name: string; sets: FitnessSet[] }[];
}

export interface FitnessGoals {
  steps: number;
  sleepMin: number;
  activeMin: number;
}

export interface FitnessData {
  /** Oldest first, one entry per calendar day, ending today. */
  days: FitnessDay[];
  goals: FitnessGoals;
  /** Newest first. */
  workouts: FitnessWorkout[];
  /** Minutes since the newest wearable metric was synced, or null if nothing has synced. */
  syncedMinutesAgo: number | null;
  deviceLabel: string;
  /** True when no wearable data exists yet and example numbers are shown instead. */
  isSample: boolean;
}

export const DEFAULT_GOALS: FitnessGoals = { steps: 10_000, sleepMin: 480, activeMin: 30 };

/** Metric.kind values the sync job writes (source "fitbit"). Sleep and run rows carry extra detail in Metric.meta. */
export const METRIC_KINDS = {
  steps: "steps",
  sleepMin: "sleep_min",
  restingHr: "resting_hr",
  hrv: "hrv",
  activeMin: "active_min",
  calories: "calories",
  runKm: "run_km",
  /** From a smart scale (e.g. VeSync) that syncs into Fitbit. */
  weightKg: "weight_kg",
  bodyFatPct: "body_fat_pct",
} as const;

export function formatSleep(min: number | null): string {
  if (min == null) return "–";
  return `${Math.floor(min / 60)}h ${String(Math.round(min % 60)).padStart(2, "0")}m`;
}

/** Clock label for a minutes-after-18:00 value, e.g. 310 -> "11:10 pm". */
export function formatClock(minAfter18: number): string {
  const total = Math.round(minAfter18 + 18 * 60) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

export function formatPace(minPerKm: number | null): string {
  if (minPerKm == null || !isFinite(minPerKm)) return "–";
  const m = Math.floor(minPerKm);
  const s = Math.round((minPerKm - m) * 60);
  return s === 60 ? `${m + 1}:00` : `${m}:${String(s).padStart(2, "0")}`;
}

/* ---------- sessions shared by fitness, calendar and dashboard ---------- */

export type SessionKind = "gym" | "run";

/** Calendar events are tagged by title prefix ("Gym · Legs", "Run · 8 km"), so no schema change is needed and Google Calendar round-trips it. */
export function workoutKind(title: string): SessionKind | null {
  if (/^\s*(gym|lift|lifting|strength|workout)\b/i.test(title)) return "gym";
  if (/^\s*(run|running|jog)\b/i.test(title)) return "run";
  return null;
}

/** One palette for sessions everywhere: gym is olive, run is caramel. */
export const SESSION_STYLE: Record<SessionKind, { label: string; dot: string; soft: string; border: string }> = {
  gym: { label: "Gym", dot: "bg-success", soft: "bg-success-soft", border: "border-l-success" },
  run: { label: "Run", dot: "bg-caramel", soft: "bg-warning-soft", border: "border-l-caramel" },
};

export interface PlannedSession {
  id: string;
  kind: SessionKind;
  title: string;
  /** YYYY-MM-DD in UTC, matching FitnessDay.date */
  date: string;
  startAt: string;
  endAt: string;
  taskId: string | null;
}

export function formatAgo(minutes: number | null): string {
  if (minutes == null) return "never";
  if (minutes < 2) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.round(minutes / 60)} h ago`;
  return `${Math.round(minutes / 1440)} d ago`;
}
