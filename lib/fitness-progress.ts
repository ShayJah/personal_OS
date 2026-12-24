import type { FitnessData } from "@/lib/fitness-types";

/** Days of history before every norm and trend is at full strength (the heart-rate range looks back 28 days). */
export const FULL_PICTURE_DAYS = 28;

export type MilestoneUnit = "night" | "day" | "session";

export interface Milestone {
  id: "sleep" | "heart" | "link" | "lifts" | "full";
  label: string;
  have: number;
  target: number;
  unit: MilestoneUnit;
  /** What appears once this is reached. Reads after "unlocks". */
  unlocks: string;
  done: boolean;
  remaining: number;
}

export interface Progress {
  daysTracked: number;
  goalDays: number;
  phase: "empty" | "building" | "established";
  milestones: Milestone[];
  /** First unfinished milestone, sleep first, so the nudge always points at the most useful next step. */
  next: Milestone | null;
  message: string;
  tip: string | null;
}

export const plural = (n: number, unit: MilestoneUnit) => `${n} ${unit}${n === 1 ? "" : "s"}`;
const more = (n: number, unit: MilestoneUnit) => `${n} more ${unit}${n === 1 ? "" : "s"}`;

const any = (...v: (number | null)[]) => v.some((x) => x != null);

export function computeProgress(data: FitnessData): Progress {
  const days = data.days;
  const daysTracked = days.filter((d) => any(d.steps, d.sleepMin, d.restingHr, d.hrv)).length;
  const nights = days.slice(-14).filter((d) => d.sleepMin != null).length;
  const heartDays = days.filter((d) => any(d.restingHr, d.hrv)).length;
  const paired = days.filter((d) => d.sleepMin != null && d.restingHr != null).length;

  // Most sessions logged of any single lift in the last 8 weeks (needs 2 to draw a trend).
  const today = days[days.length - 1].date;
  const cutoff = Date.parse(`${today}T00:00:00Z`) - 56 * 86_400_000;
  const perLift = new Map<string, number>();
  for (const w of data.workouts) {
    if (Date.parse(w.startAt) < cutoff) continue;
    for (const e of w.exercises) if (e.sets.some((s) => s.weightKg > 0 && s.reps > 0)) perLift.set(e.name, (perLift.get(e.name) ?? 0) + 1);
  }
  const bestLift = Math.max(0, ...perLift.values());

  const make = (id: Milestone["id"], label: string, have: number, target: number, unit: MilestoneUnit, unlocks: string): Milestone => ({
    id,
    label,
    have: Math.min(have, target),
    target,
    unit,
    unlocks,
    done: have >= target,
    remaining: Math.max(0, target - have),
  });

  const milestones = [
    make("sleep", "A full week of sleep", nights, 7, "night", "your sleep debt, 7-night average and bedtime regularity"),
    make("heart", "Your heart-rate range", heartDays, 6, "day", "your personal resting HR and HRV range, and the daily recovery read"),
    make("link", "Sleep and recovery link", paired, 8, "night", "the chart of how sleep moves your resting heart rate"),
    make("lifts", "A lift trend", bestLift, 2, "session", "your estimated one-rep max trend and PR flags"),
    make("full", "The full picture", daysTracked, FULL_PICTURE_DAYS, "day", "norms and trends at full strength"),
  ];

  const next = milestones.find((m) => !m.done) ?? null;
  const phase: Progress["phase"] = daysTracked === 0 ? "empty" : daysTracked >= FULL_PICTURE_DAYS ? "established" : "building";

  let message = "";
  if (phase === "empty") message = "Connected. Wear your Air tonight and your first morning of data lands here.";
  else if (next) message = `Day ${daysTracked} of ${FULL_PICTURE_DAYS}. ${more(next.remaining, next.unit)} to unlock ${next.unlocks}.`;
  else message = `Day ${daysTracked}. Everything is unlocked.`;

  const tip = nights < 7 ? "Wear it to bed tonight. Sleep is what unlocks the most." : null;
  return { daysTracked, goalDays: FULL_PICTURE_DAYS, phase, milestones, next, message, tip };
}
