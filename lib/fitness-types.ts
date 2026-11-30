/** Plain data shapes for the fitness page and dashboard card. Safe to import from client or server. */

export interface FitnessDay {
  /** YYYY-MM-DD */
  date: string;
  steps: number | null;
  sleepMin: number | null;
  restingHr: number | null;
  activeMin: number | null;
  calories: number | null;
}

export interface FitnessWorkout {
  id: string;
  title: string;
  startAt: string;
  durationMin: number;
  volumeKg: number;
  exerciseCount: number;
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
  workouts: FitnessWorkout[];
  /** ISO timestamp of the newest synced wearable metric, or null if nothing has synced. */
  lastSync: string | null;
  deviceLabel: string;
}

export const DEFAULT_GOALS: FitnessGoals = { steps: 10_000, sleepMin: 480, activeMin: 30 };

export const METRIC_KINDS = {
  steps: "steps",
  sleepMin: "sleep_min",
  restingHr: "resting_hr",
  activeMin: "active_min",
  calories: "calories",
} as const;

export function formatSleep(min: number | null): string {
  if (min == null) return "–";
  return `${Math.floor(min / 60)}h ${String(Math.round(min % 60)).padStart(2, "0")}m`;
}

export function average(values: (number | null)[]): number | null {
  const v = values.filter((x): x is number => x != null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}
