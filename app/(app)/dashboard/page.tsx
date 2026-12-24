import { requireSession } from "@/lib/auth/dal";
import { getUserPreferences, userToday } from "@/lib/user/preferences";
import { prisma } from "@/lib/db";
import { getFitnessData } from "@/lib/fitness";
import { computeInsights } from "@/lib/fitness-insights";
import { getBodyStats } from "@/lib/body";
import { loadQueue } from "@/lib/my-agents/sheet";
import { HomeView } from "./home-view";

export const metadata = { title: "Home" };

const DAY_MS = 86_400_000;

/**
 * Home: one screen that says where things stand and leads to every page.
 * The detail lives on each page; this only points the way.
 */
export default async function HomePage() {
  const session = await requireSession();
  const userId = session.user.id;
  const today = await userToday(userId);
  const tomorrow = new Date(today.getTime() + DAY_MS);
  const now = new Date();

  const [prefs, dueToday, overdue, upcoming, fitness, body, queue, pendingDrafts] = await Promise.all([
    getUserPreferences(userId),
    prisma.task.count({ where: { userId, completed: false, dueDate: { gte: today, lt: tomorrow } } }),
    prisma.task.count({ where: { userId, completed: false, dueDate: { lt: today } } }),
    prisma.calendarEvent.findMany({
      where: { userId, startAt: { gte: now, lt: tomorrow } },
      orderBy: { startAt: "asc" },
      select: { title: true, startAt: true },
    }),
    getFitnessData(userId),
    getBodyStats(userId),
    loadQueue(userId),
    prisma.emailDraft.count({ where: { status: "pending", crmRecord: { business: { userId } } } }),
  ]);

  const insights = computeInsights(fitness);

  return (
    <HomeView
      firstName={session.user.name?.split(" ")[0]}
      now={now}
      timezone={prefs.timezone}
      dueToday={dueToday}
      overdue={overdue}
      nextEvent={upcoming[0] ?? null}
      eventsLeft={upcoming.length}
      recovery={insights.recovery.state}
      body={body}
      agents={{
        needsYou: queue.ok ? queue.tasks.filter((t) => t.lane === "needs_you").length : null,
        working: queue.ok ? queue.tasks.filter((t) => t.lane === "running").length : null,
        pendingDrafts,
      }}
    />
  );
}
