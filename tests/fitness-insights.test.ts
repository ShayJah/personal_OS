import { describe, expect, it } from "vitest";
import { computeInsights, mean, pearson, sd, slope } from "@/lib/fitness-insights";
import { buildDemoFitness } from "@/lib/fitness-demo";

describe("stat helpers", () => {
  it("computes mean, sample sd, pearson r and slope", () => {
    expect(mean([2, 4, 6])).toBe(4);
    expect(sd([2, 4, 6])).toBeCloseTo(2);
    expect(pearson([1, 2, 3, 4], [2, 4, 6, 8])).toBeCloseTo(1);
    expect(pearson([1, 2, 3, 4], [8, 6, 4, 2])).toBeCloseTo(-1);
    expect(slope([1, 2, 3], [3, 5, 7])).toBeCloseTo(2);
    expect(pearson([1, 2], [1, 2])).toBeNull();
  });
});

describe("computeInsights", () => {
  const data = buildDemoFitness(new Date("2026-11-30T00:00:00Z"));
  const ins = computeInsights(data);

  it("summarises sleep from the last night logged", () => {
    expect(ins.sleep.lastMin).toBe(data.days[data.days.length - 1].sleepMin);
    expect(ins.sleep.debt7Min).toBeGreaterThanOrEqual(0);
    const p = ins.sleep.stagePct!;
    expect(p.deep + p.rem + p.light + p.awake).toBeGreaterThanOrEqual(98);
    expect(p.deep + p.rem + p.light + p.awake).toBeLessThanOrEqual(102);
  });

  it("builds an 8-week Monday-first grid ending this week", () => {
    expect(ins.grid).toHaveLength(56);
    expect(new Date(`${ins.grid[0].date}T00:00:00Z`).getUTCDay()).toBe(1);
    expect(ins.grid.some((c) => c.gym)).toBe(true);
    expect(ins.grid.some((c) => c.run)).toBe(true);
  });

  it("finds the sleep to same-day resting HR link the demo data is built with", () => {
    expect(ins.correlation.n).toBeGreaterThan(20);
    expect(ins.correlation.r!).toBeLessThan(-0.3);
    expect(ins.correlation.bpmPerHour!).toBeLessThan(0);
  });

  it("reports unknown recovery and a placeholder headline with no history", () => {
    const empty = { ...data, days: data.days.map((d) => ({ ...d, hrv: null, restingHr: null, sleepMin: null, sleep: null, steps: null, run: null })), workouts: [] };
    const e = computeInsights(empty);
    expect(e.recovery.state).toBe("unknown");
    expect(e.headline).toMatch(/baseline/i);
    expect(e.correlation.r).toBeNull();
  });
});
