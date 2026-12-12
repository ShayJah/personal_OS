import "server-only";
import { prisma } from "@/lib/db";
import { METRIC_KINDS } from "@/lib/fitness-types";

const DAY_MS = 86_400_000;

export interface BodyStats {
  weightKg: number | null;
  bodyFatPct: number | null;
  /** Date of the newest weigh-in, YYYY-MM-DD. */
  lastDate: string | null;
  /** Newest weight minus the newest weight at least 7 days older, or null without two readings. */
  weekChangeKg: number | null;
}

/** Newest smart-scale readings from the Fitbit sync. Null values mean nothing has synced yet. */
export async function getBodyStats(userId: string): Promise<BodyStats> {
  const since = new Date(Date.now() - 60 * DAY_MS);
  const rows = await prisma.metric.findMany({
    where: { userId, kind: { in: [METRIC_KINDS.weightKg, METRIC_KINDS.bodyFatPct] }, date: { gte: since } },
    orderBy: { date: "desc" },
    select: { kind: true, value: true, date: true },
  });
  const weights = rows.filter((r) => r.kind === METRIC_KINDS.weightKg);
  const fat = rows.find((r) => r.kind === METRIC_KINDS.bodyFatPct);
  const latest = weights[0];
  const weekAgo = latest ? weights.find((r) => latest.date.getTime() - r.date.getTime() >= 7 * DAY_MS) : undefined;
  return {
    weightKg: latest ? Number(latest.value) : null,
    bodyFatPct: fat ? Number(fat.value) : null,
    lastDate: latest ? latest.date.toISOString().slice(0, 10) : null,
    weekChangeKg: latest && weekAgo ? Math.round((Number(latest.value) - Number(weekAgo.value)) * 10) / 10 : null,
  };
}
