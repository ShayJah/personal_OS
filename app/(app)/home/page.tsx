import Link from "next/link";
import { requireSession } from "@/lib/auth/dal";
import { prisma } from "@/lib/db";
import { userToday } from "@/lib/user/preferences";
import { getPrioritiesForDate } from "@/lib/priorities";
import { recentAgentRuns, spendLast24h, DAILY_USD_CAP } from "@/lib/home";
import { parseDigest, DIGEST_TYPE } from "@/lib/agents/home-digest";
import { getBodyStats } from "@/lib/body";
import { Card } from "@/components/ui/card";

const DAY_MS = 86_400_000;

export default async function HomeBasePage() {
  const session = await requireSession();
  const userId = session.user.id;
  const today = await userToday(userId);
  const tomorrow = new Date(today.getTime() + DAY_MS);

  const [priorities, dueCount, digest, runs, pendingDrafts, spend, body] = await Promise.all([
    getPrioritiesForDate(userId, today),
    prisma.task.count({ where: { userId, completed: false, dueDate: { lt: tomorrow } } }),
    prisma.report.findFirst({ where: { userId, type: DIGEST_TYPE }, orderBy: { periodStart: "desc" } }),
    recentAgentRuns(userId),
    prisma.emailDraft.count({ where: { status: "pending", crmRecord: { business: { userId } } } }),
    spendLast24h(userId),
    getBodyStats(userId),
  ]);
  const shipped = digest ? parseDigest(digest.content) : [];

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5">
      <h1 className="font-serif text-4xl font-extrabold uppercase tracking-wide">Home base</h1>
      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <p className="eyebrow">Today</p>
          {priorities.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No priorities set yet.</p>
          ) : (
            <ol className="mt-3 space-y-2 text-lg">
              {priorities.slice(0, 3).map((p) => (
                <li key={p.id ?? p.content}>{p.content}</li>
              ))}
            </ol>
          )}
          <p className="mt-4 text-sm text-muted">
            {dueCount} {dueCount === 1 ? "task" : "tasks"} due or overdue ·{" "}
            <Link href="/dashboard" className="underline">
              Open Today
            </Link>
          </p>
        </Card>

        <Card>
          <p className="eyebrow">Shipped this week</p>
          {shipped.length === 0 ? (
            <p className="mt-3 text-sm text-muted">The first summary lands after tonight&apos;s digest.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {shipped.map((i) => (
                <li key={i.title}>
                  <span className="font-semibold">{i.title}</span>
                  <span className="block text-sm text-muted">{i.line}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <p className="eyebrow">Agents</p>
          <p className="mt-3 text-lg">
            {pendingDrafts} {pendingDrafts === 1 ? "draft needs" : "drafts need"} your approval
          </p>
          <p className="text-sm text-muted">
            Spend, last 24h: ${spend.toFixed(2)} of ${DAILY_USD_CAP.toFixed(2)}
          </p>
          <ul className="mt-3 space-y-1 text-sm">
            {runs.length === 0 && <li className="text-muted">No runs in the last 24 hours.</li>}
            {runs.map((r) => (
              <li key={r.id}>
                {r.agent} · {r.status}
              </li>
            ))}
          </ul>
          <div className="mt-3 flex gap-4 text-sm">
            {pendingDrafts > 0 && (
              <Link href="/outreach" className="underline">
                Review drafts
              </Link>
            )}
            <Link href="/agents" className="underline">
              Open My agents
            </Link>
          </div>
        </Card>

        <Card>
          <p className="eyebrow">Body</p>
          {body.weightKg == null ? (
            <p className="mt-3 text-sm text-muted">
              No weigh-ins yet. Link your scale to Fitbit in the VeSync app and they sync here with your other Fitbit data.
            </p>
          ) : (
            <>
              <p className="mt-3 text-3xl font-semibold">{body.weightKg.toFixed(1)} kg</p>
              <p className="text-sm text-muted">
                {body.bodyFatPct != null && `${body.bodyFatPct.toFixed(1)}% body fat · `}
                {body.weekChangeKg != null && `${body.weekChangeKg > 0 ? "+" : ""}${body.weekChangeKg.toFixed(1)} kg in a week · `}
                weighed {body.lastDate}
              </p>
            </>
          )}
          <Link href="/fitness" className="mt-3 inline-block text-sm underline">
            Open Fitness
          </Link>
        </Card>
      </div>
    </div>
  );
}
