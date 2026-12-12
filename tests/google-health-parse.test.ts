import { describe, expect, it } from "vitest";
import { parseActiveMinutes, parseDailySteps, parseHrv, parseRestingHr, parseRuns, parseSleep } from "@/lib/google-health-parse";

const civil = (y: number, mo: number, d: number, h = 0, mi = 0) => ({ date: { year: y, month: mo, day: d }, time: { hours: h, minutes: mi } });

describe("daily roll-ups", () => {
  it("reads step counts, which the API returns as strings", () => {
    const out = parseDailySteps({ rollupDataPoints: [{ civilStartTime: civil(2026, 11, 29), steps: { countSum: "10234" } }, { civilStartTime: civil(2026, 11, 30), steps: { countSum: "6932" } }] });
    expect(out).toEqual([{ date: "2026-11-29", steps: 10234 }, { date: "2026-11-30", steps: 6932 }]);
  });
  it("counts moderate and vigorous minutes but not light", () => {
    const out = parseActiveMinutes({ rollupDataPoints: [{ civilStartTime: civil(2026, 11, 30), activeMinutes: { activeMinutesRollupByActivityLevel: [{ activityLevel: "LIGHT", activeMinutesSum: "120" }, { activityLevel: "MODERATE", activeMinutesSum: "31" }, { activityLevel: "VIGOROUS", activeMinutesSum: "12" }] } }] });
    expect(out).toEqual([{ date: "2026-11-30", minutes: 43 }]);
  });
});

describe("daily summaries", () => {
  it("reads resting heart rate and HRV", () => {
    expect(parseRestingHr({ dataPoints: [{ dailyRestingHeartRate: { date: { year: 2026, month: 11, day: 30 }, beatsPerMinute: "56" } }] })).toEqual([{ date: "2026-11-30", bpm: 56 }]);
    expect(parseHrv({ dataPoints: [{ dailyHeartRateVariability: { date: { year: 2026, month: 11, day: 30 }, averageHeartRateVariabilityMilliseconds: 61.234 } }] })).toEqual([{ date: "2026-11-30", ms: 61.2 }]);
  });
  it("skips points with no value", () => {
    expect(parseRestingHr({ dataPoints: [{ dailyRestingHeartRate: { date: { year: 2026, month: 11, day: 30 } } }] })).toEqual([]);
    expect(parseHrv({})).toEqual([]);
  });
});

describe("parseSleep", () => {
  const night = (endDay: number, asleep: string, main: boolean) => ({
    sleep: {
      interval: { civilStartTime: civil(2026, 11, endDay - 1, 23, 12), civilEndTime: civil(2026, 11, endDay, 6, 58) },
      metadata: { mainSleep: main },
      summary: { minutesAsleep: asleep, stagesSummary: [{ type: "DEEP", minutes: "76" }, { type: "REM", minutes: "94" }, { type: "LIGHT", minutes: "294" }, { type: "AWAKE", minutes: "21" }] },
      stages: [
        { startTime: "2026-11-30T04:12:00Z", endTime: "2026-11-30T04:42:00Z", type: "LIGHT" },
        { startTime: "2026-11-30T04:42:00Z", endTime: "2026-11-30T05:12:00Z", type: "LIGHT" },
        { startTime: "2026-11-30T05:12:00Z", endTime: "2026-11-30T05:42:00Z", type: "DEEP" },
      ],
    },
  });
  it("files a night under the wake date with stage detail and merges adjacent stages", () => {
    const [n] = parseSleep({ dataPoints: [night(30, "464", true)] });
    expect(n.date).toBe("2026-11-30");
    expect(n.sleepMin).toBe(464);
    expect(n.meta).toMatchObject({ start: "23:12", end: "06:58", deepMin: 76, remMin: 94, lightMin: 294, awakeMin: 21 });
    expect(n.meta.segments).toEqual([["light", 60], ["deep", 30]]);
  });
  it("keeps the main sleep and drops a nap on the same day", () => {
    const out = parseSleep({ dataPoints: [night(30, "50", false), night(30, "464", true)] });
    expect(out).toHaveLength(1);
    expect(out[0].sleepMin).toBe(464);
  });
});

describe("parseRuns", () => {
  const run = (type: string, mm: number, dur: string, hr: string, day = 30) => ({
    exercise: { exerciseType: type, activeDuration: dur, interval: { civilStartTime: civil(2026, 11, day, 7, 0) }, metricsSummary: { distanceMillimeters: mm, averageHeartRateBeatsPerMinute: hr } },
  });
  it("converts millimetres to km and seconds to minutes", () => {
    expect(parseRuns({ dataPoints: [run("RUNNING", 8_000_000, "2760s", "152")] })).toEqual([{ date: "2026-11-30", km: 8, meta: { durationMin: 46, avgHr: 152 } }]);
  });
  it("ignores non-run exercises and sums two runs on one day", () => {
    const out = parseRuns({ dataPoints: [run("BIKING", 20_000_000, "3600s", "130"), run("RUNNING", 5_000_000, "1500s", "150"), run("TREADMILL", 3_000_000, "1000s", "160")] });
    expect(out).toHaveLength(1);
    expect(out[0].km).toBe(8);
    expect(out[0].meta.durationMin).toBe(42);
  });
});

describe("smart scale (weight and body fat)", () => {
  const sample = (y: number, mo: number, d: number, h: number, mi: number) => ({ physicalTime: "x", civilTime: civil(y, mo, d, h, mi) });
  it("keeps the newest weigh-in of each day, in kg with one decimal", async () => {
    const { parseWeight } = await import("@/lib/google-health-parse");
    const out = parseWeight({
      dataPoints: [
        { weight: { weightGrams: 78450, sampleTime: sample(2026, 12, 11, 7, 5) } },
        { weight: { weightGrams: 78100, sampleTime: sample(2026, 12, 11, 21, 0) } },
        { weight: { weightGrams: 0, sampleTime: sample(2026, 12, 10, 7, 0) } },
      ],
    });
    expect(out).toEqual([{ date: "2026-12-11", kg: 78.1 }]);
  });
  it("reads body fat percentages and ignores impossible values", async () => {
    const { parseBodyFat } = await import("@/lib/google-health-parse");
    const out = parseBodyFat({
      dataPoints: [
        { bodyFat: { percentage: 17.26, sampleTime: sample(2026, 12, 11, 7, 5) } },
        { bodyFat: { percentage: 140, sampleTime: sample(2026, 12, 10, 7, 5) } },
      ],
    });
    expect(out).toEqual([{ date: "2026-12-11", pct: 17.3 }]);
  });
});
