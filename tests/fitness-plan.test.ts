import { describe, expect, it } from "vitest";
import { computeInsights } from "@/lib/fitness-insights";
import { buildWeekPlan, localToUtcMin, ringFractions } from "@/lib/fitness-plan";
import { buildDemoFitness } from "@/lib/fitness-demo";
import { workoutKind } from "@/lib/fitness-types";

describe("workoutKind", () => {
  it("tags calendar titles by prefix and ignores everything else", () => {
    expect(workoutKind("Gym · Legs")).toBe("gym");
    expect(workoutKind("lifting")).toBe("gym");
    expect(workoutKind("Run · ~8 km")).toBe("run");
    expect(workoutKind("Gymnastics class")).toBeNull();
    expect(workoutKind("Runway review")).toBeNull();
    expect(workoutKind("Dentist")).toBeNull();
  });
});

describe("buildWeekPlan", () => {
  const data = buildDemoFitness(new Date("2026-11-30T00:00:00Z")); // a Monday
  const ins = computeInsights(data);

  it("covers Monday to Sunday and marks today", () => {
    const plan = buildWeekPlan(data, ins, []);
    expect(plan).toHaveLength(7);
    expect(plan[0].date).toBe("2026-11-30");
    expect(plan[0].isToday).toBe(true);
    expect(plan[6].date).toBe("2026-12-06");
  });

  it("does not suggest a session already done today", () => {
    const plan = buildWeekPlan(data, ins, []);
    expect(plan[0].done.some((d) => d.kind === "gym")).toBe(true);
    expect(plan[0].suggestions.some((s) => s.kind === "gym")).toBe(false);
  });

  it("suggests gym on usual training weekdays and rotates the workout title", () => {
    const plan = buildWeekPlan(data, ins, []);
    const wed = plan[2];
    const fri = plan[4];
    expect(wed.suggestions.find((s) => s.kind === "gym")).toBeTruthy();
    expect(fri.suggestions.find((s) => s.kind === "gym")).toBeTruthy();
    expect(wed.suggestions.find((s) => s.kind === "gym")!.label).not.toBe(fri.suggestions.find((s) => s.kind === "gym")!.label);
  });

  it("stops suggesting a kind once it is on the calendar", () => {
    const planned = [{ id: "e1", kind: "gym" as const, title: "Gym · Legs", date: "2026-12-02", startAt: "2026-12-02T17:00:00Z", endAt: "2026-12-02T18:00:00Z", taskId: null }];
    const plan = buildWeekPlan(data, ins, planned);
    expect(plan[2].planned).toHaveLength(1);
    expect(plan[2].suggestions.some((s) => s.kind === "gym")).toBe(false);
  });

  it("never suggests on past days", () => {
    const later = buildDemoFitness(new Date("2026-12-03T00:00:00Z")); // Thursday
    const plan = buildWeekPlan(later, computeInsights(later), []);
    expect(plan.filter((d) => d.isPast).every((d) => d.suggestions.length === 0)).toBe(true);
  });
});

describe("ringFractions", () => {
  it("scales each ring against its goal", () => {
    const data = buildDemoFitness(new Date("2026-11-30T00:00:00Z"));
    const r = ringFractions(data, computeInsights(data));
    expect(r.sleep).toBeGreaterThan(0.5);
    expect(r.steps).toBeCloseTo(6930 / 10000, 1);
    expect(r.gymTarget).toBeGreaterThanOrEqual(3);
  });
});

describe("localToUtcMin", () => {
  it("converts a local clock time to UTC minutes, across DST", () => {
    expect(localToUtcMin("2026-12-02", 7 * 60, "America/Toronto")).toBe(12 * 60); // EST, UTC-5
    expect(localToUtcMin("2026-07-02", 7 * 60, "America/Toronto")).toBe(11 * 60); // EDT, UTC-4
    expect(localToUtcMin("2026-12-02", 7 * 60, "UTC")).toBe(7 * 60);
    expect(localToUtcMin("2026-12-02", 23 * 60, "Asia/Tokyo")).toBe(14 * 60); // wraps past midnight
  });
});
