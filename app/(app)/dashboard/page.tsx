import { requireSession } from "@/lib/auth/dal";
import { userToday } from "@/lib/user/preferences";
import { getPrioritiesForDate } from "@/lib/priorities";
import { listHabitsWithHistory } from "@/lib/habits";
import { listEventsForRange } from "@/lib/calendar";
import { listDueFollowUps } from "@/lib/today";
import { prisma } from "@/lib/db";
import { toDateOnly } from "@/lib/date";
import { getFitnessData } from "@/lib/fitness";
import { getFitnessContext } from "@/lib/training";
import { getBodyStats } from "@/lib/body";
import { recentAgentRuns, spendLast24h, DAILY_USD_CAP } from "@/lib/home";
import { parseDigest, DIGEST_TYPE } from "@/lib/agents/home-digest";
import { loadQueue } from "@/lib/my-agents/sheet";
import { demoTasks } from "@/lib/my-agents/demo";
import { TodayView } from "./today-view";

const DAY_MS = 86_400_000;

export default async function DashboardPage() {
  const session = await requireSession();
  const userId = session.user.id;
  const today = await userToday(userId);
  const tomorrow = new Date(today.getTime() + DAY_MS);

  const [
    priorities, tasks, dueTodayCount, overdueCount, openTaskCount, habits, notifications, events, followUps, fitness, fitnessContext,
    body, queue, runs, spend, pendingDrafts, digest,
  ] = await Promise.all([
      getPrioritiesForDate(userId, today),
      prisma.task.findMany({
        where: { userId, completed: false, dueDate: { lt: tomorrow } },
        orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }],
        take: 8,
        select: { id: true, title: true, dueDate: true },
      }),
      prisma.task.count({
        where: { userId, completed: false, dueDate: { gte: today, lt: tomorrow } },
      }),
      prisma.task.count({ where: { userId, completed: false, dueDate: { lt: today } } }),
      prisma.task.count({ where: { userId, completed: false } }),
      listHabitsWithHistory(userId),
      prisma.notification.findMany({
        where: { userId, readAt: null },
        orderBy: { createdAt: "desc" },
        take: 3,
      }),
      listEventsForRange(userId, today, tomorrow),
      listDueFollowUps(userId, tomorrow),
      getFitnessData(userId),
      getFitnessContext(userId),
      getBodyStats(userId),
      loadQueue(userId),
      recentAgentRuns(userId),
      spendLast24h(userId),
      prisma.emailDraft.count({ where: { status: "pending", crmRecord: { business: { userId } } } }),
      prisma.report.findFirst({ where: { userId, type: DIGEST_TYPE }, orderBy: { periodStart: "desc" } }),
    ]);

  return (
    <TodayView
      firstName={session.user.name?.split(" ")[0]}
      now={new Date()}
      priorities={priorities.map((p) => p.content)}
      tasks={tasks.map((t) => ({
        id: t.id,
        title: t.title,
        daysOverdue: t.dueDate
          ? Math.max(0, Math.floor((today.getTime() - toDateOnly(t.dueDate).getTime()) / DAY_MS))
          : 0,
      }))}
      dueTodayCount={dueTodayCount}
      overdueCount={overdueCount}
      openTaskCount={openTaskCount}
      habits={habits.map((h) => ({ id: h.id, name: h.name, done: h.completedToday, streak: h.streak }))}
      notifications={notifications.map((n) => ({
        id: n.id,
        title: n.title,
        payload: n.payload as { priorities?: { title: string; why: string }[] } | null,
      }))}
      events={events}
      followUps={followUps}
      fitness={fitness}
      plannedSessions={fitnessContext.planned}
      timezone={fitnessContext.timezone}
      body={body}
      agents={{
        // Same rule as My agents: made-up rows only when the sheet can't be read, and labelled as such.
        tasks: queue.ok ? queue.tasks : demoTasks(),
        demo: queue.ok ? null : queue.message,
        pendingDrafts,
        spend,
        spendCap: DAILY_USD_CAP,
        shipped: digest ? parseDigest(digest.content) : [],
        runs,
      }}
    />
  );
}
