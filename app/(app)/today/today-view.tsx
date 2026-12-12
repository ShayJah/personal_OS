import Link from "next/link";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { PageHeader, Stat } from "@/components/layout/page-header";
import { ViewTabs } from "@/components/layout/view-tabs";
import { SESSION_STYLE, workoutKind } from "@/lib/fitness-types";
import { Priorities } from "./priorities-card";
import { TodayTasks, type TodayTask } from "./today-tasks";
import { HabitCheckin, type HabitItem } from "./habit-checkin";
import { NotificationsCard } from "./notifications-card";

function headline(dueToday: number, overdue: number) {
  if (overdue > 0 && dueToday > 0) return "A full day, and a backlog to clear.";
  if (overdue > 0) return "Nothing due today. Clear the backlog.";
  if (dueToday > 0) return "A focused day. Start with the first thing.";
  return "A clear day. Make it count.";
}

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

export type TodayViewProps = {
  now: Date;
  timezone: string;
  priorities: string[];
  tasks: TodayTask[];
  dueTodayCount: number;
  overdueCount: number;
  openTaskCount: number;
  habits: HabitItem[];
  notifications: {
    id: string;
    title: string;
    payload: { priorities?: { title: string; why: string }[] } | null;
  }[];
  events: { id: string; title: string; location: string | null; startAt: Date }[];
  followUps: {
    total: number;
    records: {
      id: string;
      nextAction: string | null;
      contact: { name: string };
      business: { id: string; name: string };
    }[];
  };
};

/** Today has one job: what to do today. Your top three and what's due, the schedule, habits and follow-ups. */
export function TodayView({
  now,
  timezone,
  priorities,
  tasks,
  dueTodayCount,
  overdueCount,
  openTaskCount,
  habits,
  notifications,
  events,
  followUps,
}: TodayViewProps) {
  const inZone = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { ...opts, timeZone: timezone });
  const dateLine = inZone({ weekday: "long", month: "long", day: "numeric" }).format(now);
  const formatTime = (d: Date) => inZone({ hour: "numeric", minute: "2-digit" }).format(d);

  const habitsDone = habits.filter((h) => h.done).length;
  const habitsLeft = habits.length - habitsDone;
  const sorted = [...events].sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  const nextIndex = sorted.findIndex((e) => e.startAt.getTime() >= now.getTime());
  const next = nextIndex >= 0 ? sorted[nextIndex] : null;

  const focus = (
    <Card className="rounded-3xl p-5 sm:p-7">
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-10">
        <Priorities initial={priorities} />
        <TodayTasks totalOpen={openTaskCount} tasks={tasks} />
      </div>
    </Card>
  );

  const schedule = (
    <Card className="rounded-3xl p-5 sm:p-7">
      <SectionTitle title="Schedule" href="/calendar" linkLabel="Open calendar" />
      {sorted.length === 0 ? (
        <Empty text="Nothing scheduled. Your day is open." />
      ) : (
        <ol className="relative mt-5 space-y-5 before:absolute before:bottom-2 before:left-[5.3rem] before:top-2 before:w-px before:bg-border-strong">
          {sorted.map((event, i) => {
            const kind = workoutKind(event.title);
            const past = event.startAt.getTime() < now.getTime();
            const isNext = i === nextIndex;
            return (
              <li key={event.id} className={cn("relative flex items-start gap-4", past && "opacity-55")}>
                <span className="w-16 shrink-0 pt-0.5 text-right font-mono text-xs text-muted">{formatTime(event.startAt)}</span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "relative z-10 mt-1.5 size-2.5 shrink-0 rounded-full ring-4 ring-surface",
                    isNext ? "bg-caramel" : kind ? SESSION_STYLE[kind].dot : past ? "bg-muted-soft" : "bg-accent/50"
                  )}
                />
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate text-[15px]", isNext && "font-medium")}>{event.title}</span>
                  <span className="block truncate text-xs text-muted">
                    {isNext ? "Up next" : past ? "Done" : "Later"}
                    {event.location && ` · ${event.location}`}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );

  const habitsView = (
    <Card className="rounded-3xl p-5 sm:p-7">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-2xl">Habits</h2>
        <span className="font-mono text-sm text-muted">
          {habitsDone} of {habits.length} done
        </span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-sunken">
        <div
          className="h-full rounded-full bg-success transition-[width] duration-500"
          style={{ width: `${habits.length ? (habitsDone / habits.length) * 100 : 0}%` }}
        />
      </div>
      <HabitCheckin habits={habits} />
    </Card>
  );

  const followUpsView = (
    <Card className="rounded-3xl p-5 sm:p-7">
      <SectionTitle title="Follow-ups due" href="/outreach" linkLabel="Open outreach" />
      {followUps.total === 0 ? (
        <Empty text="No follow-ups due today." />
      ) : (
        <>
          <ul className="mt-3 divide-y divide-border">
            {followUps.records.map((record) => (
              <li key={record.id}>
                <Link href={`/businesses/${record.business.id}/contacts/${record.id}`} className="press group flex min-h-14 items-center gap-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px]">{record.contact.name}</span>
                    <span className="block truncate text-xs text-muted">
                      {record.nextAction ?? "Follow up"} · {record.business.name}
                    </span>
                  </span>
                  <Arrow />
                </Link>
              </li>
            ))}
          </ul>
          {followUps.total > followUps.records.length && (
            <Link href="/outreach" className="press mt-2 inline-flex min-h-9 items-center text-sm text-accent hover:underline">
              See all {followUps.total} in Outreach
            </Link>
          )}
        </>
      )}
    </Card>
  );

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        eyebrow={dateLine}
        title="Today"
        summary={
          <>
            <span className="text-foreground">{headline(dueTodayCount, overdueCount)}</span> {plural(dueTodayCount, "task")} due
            {overdueCount > 0 && `, ${overdueCount} overdue`}, and {plural(events.length, "event")} on the calendar.
          </>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Stat label="Due today" value={dueTodayCount} sub={`${openTaskCount} open in total`} href="#focus" />
        <Stat label="Overdue" value={overdueCount} sub={overdueCount > 0 ? "clear these first" : "all caught up"} alert={overdueCount > 0} href="#focus" />
        <Stat label="Up next" value={next ? formatTime(next.startAt) : "–"} sub={next ? next.title : "nothing left today"} href="#schedule" />
        <Stat label="Habits" value={`${habitsDone}/${habits.length}`} sub={habitsLeft > 0 ? `${habitsLeft} to go` : "all done"} href="#habits" />
      </div>

      {notifications.length > 0 && (
        <div className="mt-4">
          <NotificationsCard notifications={notifications} />
        </div>
      )}

      <ViewTabs
        label="Parts of today"
        className="mt-4"
        views={[
          { id: "focus", label: "Focus", badge: overdueCount || undefined, content: focus },
          { id: "schedule", label: "Schedule", content: schedule },
          { id: "habits", label: "Habits", badge: habitsLeft || undefined, content: habitsView },
          { id: "follow-ups", label: "Follow-ups", badge: followUps.total || undefined, content: followUpsView },
        ]}
      />
    </div>
  );
}

function SectionTitle({ title, href, linkLabel }: { title: string; href: string; linkLabel: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="text-2xl">{title}</h2>
      <Link href={href} className="press group inline-flex min-h-9 items-center gap-1 text-sm text-muted hover:text-foreground">
        {linkLabel}
        <Arrow />
      </Link>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="mt-4 rounded-2xl border border-dashed border-border-strong px-4 py-8 text-center text-sm text-muted">{text}</p>;
}

function Arrow() {
  return (
    <svg viewBox="0 0 16 16" className="size-3.5 shrink-0 text-muted-soft transition-transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <path d="M6 3.5 10.5 8 6 12.5" />
    </svg>
  );
}
