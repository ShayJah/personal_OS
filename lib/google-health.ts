import "server-only";
import { prisma } from "@/lib/db";
import { settleInBatches } from "@/lib/api/cron";
import {
  buildGoogleAuthUrl,
  exchangeCodeForTokens,
  isGoogleConfigured,
  validAccessToken,
  type TokenResponse,
} from "@/lib/google-oauth";
import { METRIC_KINDS } from "@/lib/fitness-types";
import {
  pad2,
  parseActiveMinutes,
  parseBodyFat,
  parseDailySteps,
  parseHrv,
  parseRestingHr,
  parseRuns,
  parseSleep,
  parseWeight,
  type DataPointsResponse,
  type RollupResponse,
} from "@/lib/google-health-parse";

/** Read-only scopes. https://developers.google.com/health/scopes */
const SCOPE_PREFIX = "https://www.googleapis.com/auth/googlehealth";
export const SCOPES = {
  sleep: `${SCOPE_PREFIX}.sleep.readonly`,
  activity: `${SCOPE_PREFIX}.activity_and_fitness.readonly`,
  metrics: `${SCOPE_PREFIX}.health_metrics_and_measurements.readonly`,
} as const;

const API = "https://health.googleapis.com/v4";
const SOURCE = "fitbit";
const DAY_MS = 86_400_000;

export const isGoogleHealthConfigured = isGoogleConfigured;
export const buildAuthUrl = (redirectUri: string, state: string) =>
  buildGoogleAuthUrl(Object.values(SCOPES).join(" "), redirectUri, state);
export { exchangeCodeForTokens };

export type HealthErrorCode = "reauth" | "not_linked" | "api_disabled" | "failed";

export class HealthApiError extends Error {
  constructor(
    public code: HealthErrorCode,
    public status: number,
    message: string
  ) {
    super(message);
  }
}

async function readError(res: Response): Promise<HealthApiError> {
  let reason = "";
  let message = `Google Health API returned ${res.status}`;
  try {
    const body = (await res.json()) as { error?: { message?: string; status?: string; details?: { reason?: string }[] } };
    reason = body.error?.details?.find((d) => d.reason)?.reason ?? body.error?.status ?? "";
    message = body.error?.message ?? message;
  } catch {
    /* non-JSON error body */
  }
  if (reason === "ACCOUNT_NOT_LINKED") return new HealthApiError("not_linked", res.status, message);
  if (res.status === 401) return new HealthApiError("reauth", res.status, message);
  if (res.status === 403 || reason === "SERVICE_DISABLED") return new HealthApiError("api_disabled", res.status, message);
  return new HealthApiError("failed", res.status, message);
}

/* ---------- connection ---------- */

export async function saveConnection(userId: string, tokens: TokenResponse) {
  const base = {
    accessToken: tokens.access_token,
    expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
    scope: tokens.scope,
    lastError: null,
  };
  const existing = await prisma.googleHealthConnection.findUnique({ where: { userId } });
  if (!tokens.refresh_token) {
    if (!existing) {
      throw new Error("Google did not return a refresh token. Revoke access at https://myaccount.google.com/permissions and reconnect.");
    }
    return prisma.googleHealthConnection.update({ where: { userId }, data: base });
  }
  return prisma.googleHealthConnection.upsert({
    where: { userId },
    create: { userId, refreshToken: tokens.refresh_token, ...base },
    update: { refreshToken: tokens.refresh_token, ...base },
  });
}

export async function getConnection(userId: string) {
  const c = await prisma.googleHealthConnection.findUnique({
    where: { userId },
    select: { lastSyncAt: true, lastError: true, scope: true, connectedAt: true },
  });
  if (!c) return null;
  return { ...c, syncedMinutesAgo: c.lastSyncAt ? Math.round((Date.now() - c.lastSyncAt.getTime()) / 60_000) : null };
}

export async function isConnected(userId: string): Promise<boolean> {
  return Boolean(await prisma.googleHealthConnection.findUnique({ where: { userId }, select: { id: true } }));
}

export async function disconnect(userId: string) {
  await prisma.googleHealthConnection.deleteMany({ where: { userId } });
}

/** Confirms the Google account has a Google Health (Fitbit) profile before the connection is saved. */
export async function verifyAccountLinked(accessToken: string): Promise<void> {
  const res = await fetch(`${API}/users/me/identity`, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!res.ok) throw await readError(res);
}

async function accessTokenFor(userId: string): Promise<string> {
  const c = await prisma.googleHealthConnection.findUnique({ where: { userId } });
  if (!c) throw new HealthApiError("reauth", 401, "Google Health is not connected.");
  try {
    return await validAccessToken(c, (data) => prisma.googleHealthConnection.update({ where: { userId }, data }));
  } catch (err) {
    // Testing-mode apps have refresh tokens that expire after 7 days; Google answers invalid_grant.
    if (err instanceof Error && /invalid_grant/.test(err.message)) throw new HealthApiError("reauth", 400, "Google sign-in expired. Reconnect to keep syncing.");
    throw err;
  }
}

/* ---------- requests ---------- */

const civilDay = (d: Date) => ({ date: { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() } });
const isoDay = (d: Date) => `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;

async function rollup(token: string, type: string, from: Date, to: Date): Promise<RollupResponse> {
  const res = await fetch(`${API}/users/me/dataTypes/${type}/dataPoints:dailyRollUp`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ range: { start: civilDay(from), end: civilDay(to) }, windowSizeDays: 1 }),
  });
  if (!res.ok) throw await readError(res);
  return (await res.json()) as RollupResponse;
}

async function listAll(token: string, type: string, filter: string, pageSize?: number): Promise<DataPointsResponse> {
  const points: Record<string, unknown>[] = [];
  let pageToken: string | undefined;
  for (let page = 0; page < 10; page++) {
    // encodeURIComponent writes spaces as %20, which every server reads the same way (URLSearchParams uses "+").
    const qs = [`filter=${encodeURIComponent(filter)}`];
    if (pageSize) qs.push(`pageSize=${pageSize}`);
    if (pageToken) qs.push(`pageToken=${encodeURIComponent(pageToken)}`);
    const res = await fetch(`${API}/users/me/dataTypes/${type}/dataPoints?${qs.join("&")}`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw await readError(res);
    const body = (await res.json()) as DataPointsResponse;
    points.push(...(body.dataPoints ?? []));
    pageToken = body.nextPageToken || undefined;
    if (!pageToken) break;
  }
  return { dataPoints: points };
}

/* ---------- sync ---------- */

type Row = { kind: string; date: string; value: number; unit?: string; meta?: object };

async function writeRows(userId: string, rows: Row[]) {
  await prisma.$transaction(
    rows.map((r) => {
      const date = new Date(`${r.date}T00:00:00.000Z`);
      return prisma.metric.upsert({
        where: { userId_kind_date_source: { userId, kind: r.kind, date, source: SOURCE } },
        update: { value: r.value, unit: r.unit, meta: r.meta },
        create: { userId, kind: r.kind, date, source: SOURCE, value: r.value, unit: r.unit, meta: r.meta },
      });
    })
  );
}

export interface SyncResult {
  rows: number;
  /** Data types that could not be read, with why. A missing scope shows up here instead of failing the whole sync. */
  skipped: { type: string; code: HealthErrorCode }[];
}

/**
 * Pulls the last `days` days (30 on the first sync) and upserts Metric rows with source "fitbit".
 * Each data type is read on its own, so one missing permission never blocks the rest.
 */
export async function syncGoogleHealth(userId: string, days?: number): Promise<SyncResult> {
  const connection = await prisma.googleHealthConnection.findUnique({ where: { userId }, select: { lastSyncAt: true, scope: true } });
  if (!connection) throw new HealthApiError("reauth", 401, "Google Health is not connected.");
  const window = days ?? (connection.lastSyncAt ? 14 : 30);
  const granted = connection.scope ?? "";
  const can = (scope: string) => granted.includes(scope);

  let token: string;
  try {
    token = await accessTokenFor(userId);
  } catch (err) {
    if (err instanceof HealthApiError) await prisma.googleHealthConnection.update({ where: { userId }, data: { lastError: err.code } });
    throw err;
  }

  const today = new Date(`${isoDay(new Date())}T00:00:00.000Z`);
  const from = new Date(today.getTime() - (window - 1) * DAY_MS);
  const to = new Date(today.getTime() + DAY_MS); // exclusive
  const fromS = isoDay(from);
  const toS = isoDay(to);

  const rows: Row[] = [];
  const skipped: SyncResult["skipped"] = [];
  let attempted = 0;
  const attempt = async (type: string, scope: string, fn: () => Promise<void>) => {
    attempted++;
    if (!can(scope)) {
      skipped.push({ type, code: "reauth" });
      return;
    }
    try {
      await fn();
    } catch (err) {
      if (err instanceof HealthApiError) skipped.push({ type, code: err.code });
      else skipped.push({ type, code: "failed" });
      console.error(`Google Health ${type} sync failed:`, err);
    }
  };

  await attempt("steps", SCOPES.activity, async () => {
    for (const p of parseDailySteps(await rollup(token, "steps", from, to))) rows.push({ kind: METRIC_KINDS.steps, date: p.date, value: p.steps, unit: "steps" });
  });
  await attempt("active-minutes", SCOPES.activity, async () => {
    // The API allows at most 14 days per active-minutes roll-up.
    for (let start = from.getTime(); start < to.getTime(); start += 14 * DAY_MS) {
      const end = new Date(Math.min(start + 14 * DAY_MS, to.getTime()));
      for (const p of parseActiveMinutes(await rollup(token, "active-minutes", new Date(start), end))) rows.push({ kind: METRIC_KINDS.activeMin, date: p.date, value: p.minutes, unit: "min" });
    }
  });
  await attempt("sleep", SCOPES.sleep, async () => {
    const f = `sleep.interval.civil_end_time >= "${fromS}" AND sleep.interval.civil_end_time < "${toS}"`;
    for (const p of parseSleep(await listAll(token, "sleep", f, 25))) rows.push({ kind: METRIC_KINDS.sleepMin, date: p.date, value: p.sleepMin, unit: "min", meta: p.meta });
  });
  await attempt("resting-heart-rate", SCOPES.metrics, async () => {
    const f = `dailyRestingHeartRate.date >= "${fromS}" AND dailyRestingHeartRate.date < "${toS}"`;
    for (const p of parseRestingHr(await listAll(token, "daily-resting-heart-rate", f))) rows.push({ kind: METRIC_KINDS.restingHr, date: p.date, value: p.bpm, unit: "bpm" });
  });
  await attempt("heart-rate-variability", SCOPES.metrics, async () => {
    const f = `dailyHeartRateVariability.date >= "${fromS}" AND dailyHeartRateVariability.date < "${toS}"`;
    for (const p of parseHrv(await listAll(token, "daily-heart-rate-variability", f))) rows.push({ kind: METRIC_KINDS.hrv, date: p.date, value: p.ms, unit: "ms" });
  });
  await attempt("exercise", SCOPES.activity, async () => {
    const f = `exercise.interval.civil_start_time >= "${fromS}" AND exercise.interval.civil_start_time < "${toS}"`;
    for (const p of parseRuns(await listAll(token, "exercise", f, 25))) rows.push({ kind: METRIC_KINDS.runKm, date: p.date, value: p.km, unit: "km", meta: p.meta });
  });

  // Smart scale weigh-ins (e.g. a VeSync scale linked to Fitbit in the VeSync app) arrive as weight and body-fat samples.
  await attempt("weight", SCOPES.metrics, async () => {
    const f = `weight.sample_time.civil_time >= "${fromS}" AND weight.sample_time.civil_time < "${toS}"`;
    for (const p of parseWeight(await listAll(token, "weight", f))) rows.push({ kind: METRIC_KINDS.weightKg, date: p.date, value: p.kg, unit: "kg" });
  });
  await attempt("body-fat", SCOPES.metrics, async () => {
    const f = `body_fat.sample_time.civil_time >= "${fromS}" AND body_fat.sample_time.civil_time < "${toS}"`;
    for (const p of parseBodyFat(await listAll(token, "body-fat", f))) rows.push({ kind: METRIC_KINDS.bodyFatPct, date: p.date, value: p.pct, unit: "%" });
  });

  if (rows.length) await writeRows(userId, rows);

  const fatal = skipped.find((s) => s.code === "not_linked" || s.code === "api_disabled" || s.code === "reauth");
  await prisma.googleHealthConnection.update({
    where: { userId },
    data: { lastSyncAt: new Date(), lastError: skipped.length === attempted ? (fatal?.code ?? "failed") : null },
  });
  return { rows: rows.length, skipped };
}

export async function syncAllGoogleHealth() {
  const connections = await prisma.googleHealthConnection.findMany({ select: { userId: true } });
  return settleInBatches(connections, (c) => syncGoogleHealth(c.userId), 3);
}

