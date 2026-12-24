import { describe, expect, it } from "vitest";
import { computeProgress, plural } from "@/lib/fitness-progress";
import { buildDemoFitness } from "@/lib/fitness-demo";
import type { FitnessData } from "@/lib/fitness-types";

const blank = (d: FitnessData, keepLast: number): FitnessData => ({
  ...d,
  workouts: [],
  days: d.days.map((day, i) => (i >= d.days.length - keepLast ? day : { ...day, steps: null, sleepMin: null, sleep: null, restingHr: null, hrv: null, activeMin: null, calories: null, run: null })),
});

describe("computeProgress", () => {
  const full = buildDemoFitness(new Date("2026-11-30T00:00:00Z"));

  it("is empty with no data and says what to do", () => {
    const p = computeProgress(blank(full, 0));
    expect(p.phase).toBe("empty");
    expect(p.daysTracked).toBe(0);
    expect(p.message).toMatch(/wear your air/i);
    expect(p.next?.id).toBe("sleep");
  });

  it("counts down to each unlock, sleep first", () => {
    const p = computeProgress(blank(full, 3));
    expect(p.phase).toBe("building");
    expect(p.daysTracked).toBe(3);
    const sleep = p.milestones.find((m) => m.id === "sleep")!;
    expect(sleep).toMatchObject({ have: 3, target: 7, remaining: 4, done: false });
    expect(p.next?.id).toBe("sleep");
    expect(p.message).toBe("Day 3 of 28. 4 more nights to unlock your sleep debt, 7-night average and bedtime regularity.");
    expect(p.tip).toMatch(/wear it to bed/i);
  });

  it("moves the nudge on once sleep is unlocked", () => {
    const p = computeProgress(blank(full, 7));
    expect(p.milestones.find((m) => m.id === "sleep")!.done).toBe(true);
    expect(p.milestones.find((m) => m.id === "heart")).toMatchObject({ have: 6, remaining: 0, done: true });
    expect(p.next?.id).toBe("link"); // 7 nights is not yet the 8 paired nights the sleep-recovery chart needs
  });

  it("is established at 28 days and reports nothing left to unlock", () => {
    const p = computeProgress(full); // demo has 30 days of everything
    expect(p.phase).toBe("established");
    expect(p.milestones.every((m) => m.done)).toBe(true);
    expect(p.next).toBeNull();
    expect(p.tip).toBeNull();
  });

  it("uses Hevy sessions for the lift milestone", () => {
    const withLifts = { ...blank(full, 2), workouts: full.workouts.slice(0, 6) };
    expect(computeProgress(withLifts).milestones.find((m) => m.id === "lifts")!.done).toBe(true);
    expect(computeProgress(blank(full, 2)).milestones.find((m) => m.id === "lifts")).toMatchObject({ have: 0, remaining: 2 });
  });

  it("pluralises", () => {
    expect(plural(1, "night")).toBe("1 night");
    expect(plural(4, "session")).toBe("4 sessions");
  });
});
