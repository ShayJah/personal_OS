import Link from "next/link";
import { requireSession } from "@/lib/auth/dal";
import { listEventsForRange, startOfWeek, addDays, syncFromGoogle } from "@/lib/calendar";
import { isConnected as isGoogleCalendarConnected } from "@/lib/google-calendar";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { getTrainingForRange } from "@/lib/training";
import { SESSION_STYLE } from "@/lib/fitness-types";
import { DaySleep, DayTrainingChips } from "@/components/fitness/day-training";
import { EventRow } from "./event-row";
import { NewEventForm } from "./new-event-form";

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>;
}) {
  const session = await requireSession();
  const { week } = await searchParams;

  const requestedStart = week ? new Date(week) : new Date();
  const weekStart = startOfWeek(
    Number.isNaN(requestedStart.getTime()) ? new Date() : requestedStart
  );
  const weekEnd = addDays(weekStart, 7);
  const prevWeek = addDays(weekStart, -7);
  const nextWeek = weekEnd;

  const connected = await isGoogleCalendarConnected(session.user.id);
  if (connected) {
    await syncFromGoogle(session.user.id, weekStart, weekEnd);
  }

  const [training, events, tasks] = await Promise.all([
    getTrainingForRange(session.user.id, weekStart, weekEnd),
    listEventsForRange(session.user.id, weekStart, weekEnd),
    prisma.task.findMany({
      where: { userId: session.user.id, completed: false },
      select: { id: true, title: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const eventsByDay = days.map((day) => {
    const dayEnd = addDays(day, 1);
    return events.filter(
      (e) => new Date(e.startAt) >= day && new Date(e.startAt) < dayEnd
    );
  });

  const rangeLabel = `${weekStart.toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${addDays(weekStart, 6).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Schedule</p>
          <h1 className="mt-1 font-serif text-4xl sm:text-5xl">Calendar</h1>
          <p className="mt-1 text-sm text-muted">
            {rangeLabel}
            {connected ? (
              <span className="ml-2 text-success">· Synced with Google</span>
            ) : (
              <>
                {" "}
                ·{" "}
                <Link href="/settings" className="underline underline-offset-2">
                  Connect Google Calendar
                </Link>
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={`/calendar?week=${prevWeek.toISOString()}`}
            className="rounded-md px-2.5 py-1.5 text-sm text-muted hover:bg-foreground/5 hover:text-foreground"
          >
            ← Prev
          </Link>
          <Link
            href="/calendar"
            className="rounded-md px-2.5 py-1.5 text-sm text-muted hover:bg-foreground/5 hover:text-foreground"
          >
            Today
          </Link>
          <Link
            href={`/calendar?week=${nextWeek.toISOString()}`}
            className="rounded-md px-2.5 py-1.5 text-sm text-muted hover:bg-foreground/5 hover:text-foreground"
          >
            Next →
          </Link>
        </div>
      </div>

      <NewEventForm tasks={tasks} defaultStart={weekStart} />

      <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5"><span className={cn("size-2.5 rounded-full", SESSION_STYLE.gym.dot)} />Gym</span>
        <span className="inline-flex items-center gap-1.5"><span className={cn("size-2.5 rounded-full", SESSION_STYLE.run.dot)} />Run</span>
        <Link href="/fitness" className="ml-auto underline underline-offset-2 hover:text-foreground">Fitness →</Link>
      </p>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
        {days.map((day, i) => {
          const t = training[day.toISOString().slice(0, 10)];
          const isToday = day.toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10);
          return (
          <Card key={day.toISOString()} className={cn("space-y-2", isToday && "ring-2 ring-foreground/70")}>
            <div className="flex items-baseline justify-between gap-2">
              <p className="eyebrow">
                {DAY_LABELS[i]}{" "}
                {day.toLocaleDateString(undefined, { month: "short", day: "numeric" })}
              </p>
              <DaySleep t={t} />
            </div>
            <DayTrainingChips t={t} />
            {eventsByDay[i].length === 0 ? (
              <p className="text-xs text-muted-soft">No events</p>
            ) : (
              <div className="space-y-1.5">
                {eventsByDay[i].map((event) => (
                  <EventRow key={event.id} event={event} tasks={tasks} />
                ))}
              </div>
            )}
          </Card>
          );
        })}
      </div>
    </div>
  );
}
