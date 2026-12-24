import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const upserts: { where: unknown; create: Record<string, unknown> }[] = [];
const connUpdates: Record<string, unknown>[] = [];
let connection: Record<string, unknown> | null;

vi.mock("@/lib/db", () => ({
  prisma: {
    googleHealthConnection: {
      findUnique: vi.fn(async () => connection),
      update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        connUpdates.push(data);
        return connection;
      }),
    },
    metric: { upsert: vi.fn((args: { where: unknown; create: Record<string, unknown> }) => { upserts.push(args); return args; }) },
    $transaction: vi.fn(async (ops: unknown[]) => ops),
  },
}));

import { HealthApiError, syncGoogleHealth } from "@/lib/google-health";

const ALL = ["sleep.readonly", "activity_and_fitness.readonly", "health_metrics_and_measurements.readonly"].map((s) => `https://www.googleapis.com/auth/googlehealth.${s}`).join(" ");
const civil = (y: number, m: number, d: number, h = 0, mi = 0) => ({ date: { year: y, month: m, day: d }, time: { hours: h, minutes: mi } });

const calls: { url: string; method: string; body?: unknown }[] = [];
function mockFetch(handler: (url: string, init?: RequestInit) => unknown) {
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, method: init?.method ?? "GET", body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const out = handler(url, init) as { status?: number; json: unknown };
    return { ok: (out.status ?? 200) < 400, status: out.status ?? 200, json: async () => out.json };
  }));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-30T15:00:00Z"));
  upserts.length = 0; connUpdates.length = 0; calls.length = 0;
  connection = { accessToken: "tok", refreshToken: "ref", expiresAt: new Date("2026-11-30T16:00:00Z"), scope: ALL, lastSyncAt: new Date("2026-11-29T12:00:00Z") };
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("syncGoogleHealth", () => {
  it("calls each documented endpoint with the right filter and stores source-tagged rows", async () => {
    mockFetch((url) => {
      if (url.includes("steps/dataPoints:dailyRollUp")) return { json: { rollupDataPoints: [{ civilStartTime: civil(2026, 11, 30), steps: { countSum: "6932" } }] } };
      if (url.includes("active-minutes/dataPoints:dailyRollUp")) return { json: { rollupDataPoints: [{ civilStartTime: civil(2026, 11, 30), activeMinutes: { activeMinutesRollupByActivityLevel: [{ activityLevel: "MODERATE", activeMinutesSum: "47" }] } }] } };
      if (url.includes("/sleep/dataPoints")) return { json: { dataPoints: [{ sleep: { interval: { civilStartTime: civil(2026, 11, 29, 23, 12), civilEndTime: civil(2026, 11, 30, 6, 58) }, metadata: { mainSleep: true }, summary: { minutesAsleep: "464", stagesSummary: [{ type: "DEEP", minutes: "76" }] } } }] } };
      if (url.includes("daily-resting-heart-rate")) return { json: { dataPoints: [{ dailyRestingHeartRate: { date: { year: 2026, month: 11, day: 30 }, beatsPerMinute: "56" } }] } };
      if (url.includes("daily-heart-rate-variability")) return { json: { dataPoints: [{ dailyHeartRateVariability: { date: { year: 2026, month: 11, day: 30 }, averageHeartRateVariabilityMilliseconds: 60 } }] } };
      if (url.includes("/exercise/dataPoints")) return { json: { dataPoints: [{ exercise: { exerciseType: "RUNNING", activeDuration: "2760s", interval: { civilStartTime: civil(2026, 11, 30, 7) }, metricsSummary: { distanceMillimeters: 8_000_000, averageHeartRateBeatsPerMinute: "152" } } }] } };
      if (url.includes("/weight/dataPoints")) return { json: { dataPoints: [{ weight: { weightGrams: 78400, sampleTime: { physicalTime: "x", civilTime: civil(2026, 11, 30, 7, 2) } } }] } };
      if (url.includes("/body-fat/dataPoints")) return { json: { dataPoints: [{ bodyFat: { percentage: 17.2, sampleTime: { physicalTime: "x", civilTime: civil(2026, 11, 30, 7, 2) } } }] } };
      return { status: 404, json: {} };
    });

    const result = await syncGoogleHealth("u1");
    expect(result.skipped).toEqual([]);
    expect(result.rows).toBe(8);

    const kinds = upserts.map((u) => [u.create.kind, u.create.date && (u.create.date as Date).toISOString().slice(0, 10), u.create.value, u.create.source]);
    expect(kinds).toEqual(expect.arrayContaining([
      ["steps", "2026-11-30", 6932, "fitbit"],
      ["active_min", "2026-11-30", 47, "fitbit"],
      ["sleep_min", "2026-11-30", 464, "fitbit"],
      ["resting_hr", "2026-11-30", 56, "fitbit"],
      ["hrv", "2026-11-30", 60, "fitbit"],
      ["run_km", "2026-11-30", 8, "fitbit"],
      ["weight_kg", "2026-11-30", 78.4, "fitbit"],
      ["body_fat_pct", "2026-11-30", 17.2, "fitbit"],
    ]));
    expect(decodeURIComponent(calls.find((c) => c.url.includes("/weight/dataPoints"))!.url)).toContain('filter=weight.sample_time.civil_time >= "2026-11-17" AND weight.sample_time.civil_time < "2026-12-01"');
    expect(decodeURIComponent(calls.find((c) => c.url.includes("/body-fat/dataPoints"))!.url)).toContain('filter=body_fat.sample_time.civil_time >= "2026-11-17"');

    const steps = calls.find((c) => c.url.includes("steps/dataPoints:dailyRollUp"))!;
    expect(steps.method).toBe("POST");
    expect(steps.url).toBe("https://health.googleapis.com/v4/users/me/dataTypes/steps/dataPoints:dailyRollUp");
    expect(steps.body).toMatchObject({ windowSizeDays: 1, range: { start: { date: { year: 2026, month: 11, day: 17 } }, end: { date: { year: 2026, month: 12, day: 1 } } } });
    const sleep = decodeURIComponent(calls.find((c) => c.url.includes("/sleep/dataPoints"))!.url);
    expect(sleep).toContain('filter=sleep.interval.civil_end_time >= "2026-11-17" AND sleep.interval.civil_end_time < "2026-12-01"');
    expect(sleep).toContain("pageSize=25");
    expect(decodeURIComponent(calls.find((c) => c.url.includes("daily-resting-heart-rate"))!.url)).toContain('dailyRestingHeartRate.date >= "2026-11-17"');
    expect(calls.every((c) => c.url.startsWith("https://health.googleapis.com/v4/"))).toBe(true);

    expect(connUpdates.at(-1)).toMatchObject({ lastError: null });
  });

  it("keeps going when one data type fails and reports it", async () => {
    mockFetch((url) => (url.includes("/sleep/dataPoints") ? { status: 403, json: { error: { status: "PERMISSION_DENIED", message: "nope" } } } : { json: { rollupDataPoints: [], dataPoints: [] } }));
    const r = await syncGoogleHealth("u1");
    expect(r.skipped).toEqual([{ type: "sleep", code: "api_disabled" }]);
  });

  it("skips data types whose scope was not granted instead of failing", async () => {
    connection!.scope = "https://www.googleapis.com/auth/googlehealth.sleep.readonly";
    mockFetch(() => ({ json: { dataPoints: [] } }));
    const r = await syncGoogleHealth("u1");
    expect(r.skipped.map((s) => s.type).sort()).toEqual(["active-minutes", "body-fat", "exercise", "heart-rate-variability", "resting-heart-rate", "steps", "weight"]);
    expect(calls.every((c) => c.url.includes("/sleep/"))).toBe(true);
  });

  it("splits active-minutes into 14-day requests on the first 30-day sync", async () => {
    connection!.lastSyncAt = null;
    mockFetch(() => ({ json: { rollupDataPoints: [], dataPoints: [] } }));
    await syncGoogleHealth("u1");
    const active = calls.filter((c) => c.url.includes("active-minutes"));
    expect(active).toHaveLength(3);
  });

  it("flags an account that is not linked to Google Health", async () => {
    mockFetch(() => ({ status: 400, json: { error: { status: "FAILED_PRECONDITION", message: "x", details: [{ reason: "ACCOUNT_NOT_LINKED" }] } } }));
    const r = await syncGoogleHealth("u1");
    expect(r.skipped).toHaveLength(8);
    expect(r.skipped.every((s) => s.code === "not_linked")).toBe(true);
    expect(connUpdates.at(-1)).toMatchObject({ lastError: "not_linked" });
  });

  it("marks the connection for reconnect when the refresh token has expired", async () => {
    connection!.expiresAt = new Date("2026-11-30T14:00:00Z"); // already expired
    mockFetch(() => ({ status: 400, json: { error: "invalid_grant" } }));
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 400, text: async () => '{"error":"invalid_grant"}', json: async () => ({}) })));
    process.env.GOOGLE_CLIENT_ID = "id";
    process.env.GOOGLE_CLIENT_SECRET = "secret";
    await expect(syncGoogleHealth("u1")).rejects.toBeInstanceOf(HealthApiError);
    expect(connUpdates.at(-1)).toMatchObject({ lastError: "reauth" });
  });
});
