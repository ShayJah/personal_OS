import type { CSSProperties } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { CountUp } from "@/components/fitness/count-up";
import { FitnessCard } from "@/components/fitness/fitness-card";
import { DayDial } from "@/components/dashboard/day-dial";
import { NavIcon } from "@/components/layout/nav-icon";
import { NAV_GROUPS, type NavIcon as IconKey } from "@/components/layout/nav-items";
import { computeInsights } from "@/lib/fitness-insights";
import { ringFractions } from "@/lib/fitness-plan";
import { SESSION_STYLE, workoutKind, type FitnessData, type PlannedSession } from "@/lib/fitness-types";
import type { AgentTask } from "@/lib/my-agents/board";
import { ownerFor } from "@/lib/my-agents/areas";
import { agentByKey } from "@/lib/my-agents/roster";
import { AgentGlyph } from "@/components/agents/agent-glyph";
import { Priorities } from "./priorities-card";
import { TodayTasks, type TodayTask } from "./today-tasks";
import { HabitCheckin, type HabitItem } from "./habit-checkin";
import { NotificationsCard } from "./notifications-card";
import { SectionTabs, type SectionTab } from "@/components/layout/section-tabs";
import { AgentsSnapshot } from "./agents-snapshot";

function headline(dueToday: number, overdue: number) {
  if (overdue > 0 && dueToday > 0) return "A full day, and a backlog to clear.";
  if (overdue > 0) return "Nothing due today. Clear the backlog.";
  if (dueToday > 0) return "A focused day. Start with the first thing.";
  return "A clear day. Make it count.";
}

function greeting(hour: number) {
  if (hour < 5) return "Late night";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

export type TodayViewProps = {
  firstName?: string;
  now: Date;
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
  fitness: FitnessData;
  plannedSessions: PlannedSession[];
  timezone: string;
  followUps: {
    total: number;
    records: {
      id: string;
      nextAction: string | null;
      contact: { name: string };
      business: { id: string; name: string };
    }[];
  };
  body: { weightKg: number | null; bodyFatPct: number | null; weekChangeKg: number | null; lastDate: string | null };
  agents: {
    tasks: AgentTask[];
    demo: string | null;
    pendingDrafts: number;
    spend: number;
    spendCap: number;
    shipped: { title: string; line: string }[];
    runs: { id: string; agent: string; status: string }[];
  };
};

export function TodayView({
  firstName,
  now,
  priorities,
  tasks,
  dueTodayCount,
  overdueCount,
  openTaskCount,
  habits,
  notifications,
  events,
  followUps,
  fitness,
  plannedSessions,
  timezone,
  body,
  agents,
}: TodayViewProps) {
  const inZone = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { ...opts, timeZone: timezone });
  const hour = Number(inZone({ hour: "numeric", hourCycle: "h23" }).format(now));
  const dateLine = inZone({ weekday: "long", month: "long", day: "numeric" }).format(now);
  const formatTime = (d: Date) => inZone({ hour: "numeric", minute: "2-digit" }).format(d);

  const habitsDone = habits.filter((h) => h.done).length;
  const prioritiesSet = priorities.filter((p) => p.trim()).length;
  const ins = computeInsights(fitness);
  const fr = ringFractions(fitness, ins);
  const today = fitness.days[fitness.days.length - 1];
  const needsYou = agents.tasks.filter((t) => t.lane === "needs_you").length + agents.pendingDrafts;
  const sorted = [...events].sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  const nextIndex = sorted.findIndex((e) => e.startAt.getTime() >= now.getTime());

  const rings = [
    { key: "focus", label: "Top 3", fraction: prioritiesSet / 3, color: "var(--accent-bright)", value: `${prioritiesSet}/3` },
    { key: "habits", label: "Habits", fraction: habits.length ? habitsDone / habits.length : 0, color: "var(--success-bright)", value: `${habitsDone}/${habits.length}` },
    { key: "steps", label: "Steps", fraction: fr.steps, color: "var(--info-bright)", value: `${Math.round(fr.steps * 100)}%` },
    { key: "sleep", label: "Sleep", fraction: fr.sleep, color: "var(--violet-bright)", value: `${Math.round(fr.sleep * 100)}%` },
  ];
  const dayScore = Math.round((rings.reduce((sum, r) => sum + Math.min(1, r.fraction), 0) / rings.length) * 100);

  const stats = [
    { label: "Due today", value: dueTodayCount, sub: `${openTaskCount} open`, href: "#focus" },
    { label: "Overdue", value: overdueCount, sub: overdueCount > 0 ? "clear these first" : "all caught up", alert: overdueCount > 0, href: "#focus" },
    { label: "On calendar", value: events.length, sub: nextIndex >= 0 ? `next at ${formatTime(sorted[nextIndex].startAt)}` : "nothing left", href: "#schedule" },
    { label: "Needs your yes", value: needsYou, sub: "from your agents", alert: needsYou > 0, href: "#agents" },
  ];

  const tabs: SectionTab[] = [
    { id: "focus", label: "Focus", badge: overdueCount || undefined },
    { id: "schedule", label: "Schedule" },
    { id: "habits", label: "Habits", badge: habits.length - habitsDone || undefined },
    { id: "body", label: "Body" },
    { id: "agents", label: "Agents", badge: needsYou || undefined },
    { id: "everything", label: "Everything", badge: followUps.total || undefined },
  ];

  const recoveryWord = { primed: "Primed", steady: "Steady", strained: "Go easy", unknown: "Learning" }[ins.recovery.state];
  const hints: Partial<Record<IconKey, string>> = {
    tasks: `${openTaskCount} open`,
    outreach: followUps.total > 0 ? `${followUps.total} follow-ups` : "All caught up",
    calendar: plural(events.length, "event"),
    fitness: recoveryWord,
    agents: needsYou > 0 ? `${needsYou} need you` : "All moving",
  };

  return (
    <div className="mx-auto w-full max-w-6xl pb-20 md:pb-0">
      {/* Hero: the whole day in one dark panel */}
      <section className="ag-hero relative isolate overflow-hidden rounded-[2rem] bg-night px-5 py-6 text-[color:var(--oat-on-night)] sm:px-9 sm:py-9">
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-12">
          <div className="min-w-0">
            <p className="eyebrow fx-rise !text-[color:var(--oat-on-night)]/55" style={{ "--d": 0 } as CSSProperties}>
              Today · {dateLine}
            </p>
            <h1
              className="fx-rise mt-2 font-serif text-5xl font-extrabold uppercase leading-[0.95] tracking-wide sm:text-6xl"
              style={{ "--d": 80 } as CSSProperties}
            >
              {greeting(hour)}
              {firstName ? <span className="text-caramel">, {firstName}</span> : null}
            </h1>
            <p className="fx-rise mt-4 max-w-xl text-lg leading-snug sm:text-xl" style={{ "--d": 160 } as CSSProperties}>
              {headline(dueTodayCount, overdueCount)}
            </p>
            <p className="fx-rise mt-1.5 max-w-xl text-sm text-[color:var(--oat-on-night)]/60" style={{ "--d": 220 } as CSSProperties}>
              {plural(dueTodayCount, "task")} due
              {overdueCount > 0 && `, ${overdueCount} overdue`}, {plural(events.length, "event")} on the calendar
              {needsYou > 0 && `, and ${needsYou} ${needsYou === 1 ? "thing" : "things"} waiting on your yes`}.
            </p>

            <dl className="mt-7 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {stats.map((stat, i) => (
                <a
                  key={stat.label}
                  href={stat.href}
                  className="fx-rise ag-lift rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 transition hover:border-caramel/50"
                  style={{ "--d": 280 + i * 70 } as CSSProperties}
                >
                  <dt className="text-[11px] text-[color:var(--oat-on-night)]/55">{stat.label}</dt>
                  <dd className={cn("mt-0.5 font-mono text-3xl font-medium tabular-nums", stat.alert && "text-caramel")}>
                    <CountUp value={stat.value} delay={300 + i * 80} />
                  </dd>
                  <p className="truncate text-[11px] text-[color:var(--oat-on-night)]/45">{stat.sub}</p>
                </a>
              ))}
            </dl>
          </div>

          <DayDial
            rings={rings}
            label={`Day ${dayScore}% done: top three ${prioritiesSet} of 3, habits ${habitsDone} of ${habits.length}, steps ${rings[2].value}, sleep ${rings[3].value}`}
          >
            <p className="font-mono text-4xl font-medium tabular-nums leading-none">
              <CountUp value={dayScore} delay={500} />
              <span className="text-xl text-[color:var(--oat-on-night)]/50">%</span>
            </p>
            <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[color:var(--oat-on-night)]/55">of today</p>
          </DayDial>
        </div>
      </section>

      <div className="mt-5">
        <SectionTabs tabs={tabs} />
      </div>

      {notifications.length > 0 && (
        <div className="mb-4">
          <NotificationsCard notifications={notifications} />
        </div>
      )}

      {/* Two columns on wide screens; one column in reading order on a phone */}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start lg:gap-5">
        <div className="contents lg:block lg:space-y-5">
          <section id="focus" className="order-1 scroll-mt-20">
            <Card className="rounded-3xl p-5 sm:p-7">
              <div className="flex items-baseline justify-between">
                <p className="eyebrow">Focus</p>
                <Link href="/tasks" className="text-xs text-muted hover:text-foreground">
                  All tasks →
                </Link>
              </div>
              <div className="mt-4 grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-10">
                <Priorities initial={priorities} />
                <TodayTasks totalOpen={openTaskCount} tasks={tasks} />
              </div>
            </Card>
          </section>

          <section id="body" className="order-4 scroll-mt-20 space-y-3">
            <FitnessCard data={fitness} planned={plannedSessions} timezone={timezone} />
            <div className="grid grid-cols-3 gap-2.5">
              <BodyStat label="Weight" value={body.weightKg != null ? `${body.weightKg.toFixed(1)} kg` : "–"} sub={body.lastDate ? `weighed ${body.lastDate}` : "no weigh-ins yet"} />
              <BodyStat
                label="This week"
                value={body.weekChangeKg != null ? `${body.weekChangeKg > 0 ? "+" : ""}${body.weekChangeKg.toFixed(1)} kg` : "–"}
                sub="weight change"
              />
              <BodyStat label="Steps today" value={today?.steps != null ? today.steps.toLocaleString("en-US") : "–"} sub={`goal ${fitness.goals.steps.toLocaleString("en-US")}`} />
            </div>
          </section>
        </div>

        <aside className="contents lg:block lg:space-y-5">
          <section id="schedule" className="order-2 scroll-mt-20">
            <Card className="rounded-3xl">
              <div className="flex items-baseline justify-between">
                <p className="eyebrow">Schedule</p>
                <Link href="/calendar" className="text-xs text-muted hover:text-foreground">
                  Calendar →
                </Link>
              </div>
              {sorted.length === 0 ? (
                <p className="mt-3 text-sm text-muted">Nothing scheduled. Your day is open.</p>
              ) : (
                <ol className="relative mt-4 space-y-4 before:absolute before:bottom-1 before:left-[4.6rem] before:top-1 before:w-px before:bg-border-strong">
                  {sorted.map((event, i) => {
                    const kind = workoutKind(event.title);
                    const past = event.startAt.getTime() < now.getTime();
                    const next = i === nextIndex;
                    return (
                      <li key={event.id} className={cn("fx-rise relative flex gap-4", past && "opacity-55")} style={{ "--d": 100 + i * 60 } as CSSProperties}>
                        <span className="w-14 shrink-0 pt-0.5 text-right font-mono text-xs text-muted">{formatTime(event.startAt)}</span>
                        <span
                          aria-hidden="true"
                          className={cn(
                            "relative z-10 mt-1.5 size-2.5 shrink-0 rounded-full ring-4 ring-surface",
                            next ? "bg-caramel" : kind ? SESSION_STYLE[kind].dot : past ? "bg-muted-soft" : "bg-accent"
                          )}
                        >
                          {next && <span className="fx-ping absolute inset-0 rounded-full bg-caramel" />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px]">{event.title}</span>
                          <span className="block truncate text-xs text-muted">
                            {next ? "Up next" : past ? "Done" : ""}
                            {event.location && `${next || past ? " · " : ""}${event.location}`}
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </Card>
          </section>

          <section id="habits" className="order-3 scroll-mt-20">
            <Card className="rounded-3xl">
              <div className="flex items-baseline justify-between">
                <p className="eyebrow">Habits</p>
                <span className="font-mono text-xs text-muted">
                  {habitsDone}/{habits.length}
                </span>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-sunken">
                <div
                  className="fx-grow-x h-full rounded-full bg-success"
                  style={{ width: `${habits.length ? (habitsDone / habits.length) * 100 : 0}%`, "--d": 300 } as CSSProperties}
                />
              </div>
              <HabitCheckin habits={habits} />
            </Card>
          </section>
        </aside>
      </div>

      <section id="agents" className="mt-5 scroll-mt-20">
        <AgentsSnapshot {...agents} />
      </section>

      <section id="everything" className="mt-5 scroll-mt-20">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-5">
          <Card className="rounded-3xl">
            <p className="eyebrow">Everything else</p>
            <div className="mt-4 space-y-5">
              {NAV_GROUPS.filter((g) => g.label).map((group) => (
                <div key={group.label}>
                  <p className="mb-2 text-xs text-muted-soft">{group.label}</p>
                  <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {group.items.map((item, i) => (
                      <li key={item.href} className="fx-rise" style={{ "--d": 60 + i * 50 } as CSSProperties}>
                        <Link
                          href={item.href}
                          className="ag-lift group flex h-full items-center gap-3 rounded-2xl border border-border bg-background/60 px-3 py-3 transition hover:border-caramel/60"
                        >
                          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent transition group-hover:bg-night group-hover:text-caramel">
                            <NavIcon icon={item.icon} className="size-[18px]" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-medium leading-tight">{item.label}</span>
                            {hints[item.icon] && <span className="block truncate text-[11px] text-muted">{hints[item.icon]}</span>}
                          </span>
                          <OwnerDot href={item.href} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Card>

          <Card className="rounded-3xl">
            <div className="flex items-baseline justify-between">
              <p className="eyebrow">Outreach follow-ups</p>
              <Link href="/outreach" className="text-xs text-muted hover:text-foreground">
                Outreach →
              </Link>
            </div>
            {followUps.total === 0 ? (
              <p className="mt-3 text-sm text-muted">No follow-ups due. Nice.</p>
            ) : (
              <>
                <ul className="mt-2 divide-y divide-border">
                  {followUps.records.map((record) => (
                    <li key={record.id}>
                      <Link
                        href={`/businesses/${record.business.id}/contacts/${record.id}`}
                        className="flex min-h-11 flex-col justify-center py-2"
                      >
                        <span className="truncate text-[15px]">{record.contact.name}</span>
                        <span className="truncate text-xs text-muted">
                          {record.nextAction ?? "Follow up"} · {record.business.name}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                {followUps.total > followUps.records.length && (
                  <p className="mt-1 text-xs text-muted-soft">+{followUps.total - followUps.records.length} more</p>
                )}
              </>
            )}
          </Card>
        </div>
      </section>
    </div>
  );
}

function BodyStat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-2xl border border-border bg-surface px-3 py-3 sm:px-4">
      <p className="text-[11px] text-muted">{label}</p>
      <p className="mt-0.5 truncate font-mono text-lg font-medium tabular-nums sm:text-xl">{value}</p>
      <p className="truncate text-[11px] text-muted-soft">{sub}</p>
    </div>
  );
}

/** The agent that looks after an area, as a small glyph. A dashed ring marks a proposed owner. */
function OwnerDot({ href }: { href: string }) {
  const owner = ownerFor(href);
  if (!owner) return null;
  const agent = agentByKey(owner.agent);
  return (
    <span
      title={`${owner.live ? "Run by" : "Proposed for"} ${agent.name}: ${owner.does}`}
      className={cn("grid size-6 shrink-0 place-items-center rounded-full border", owner.live ? "border-transparent" : "border-dashed")}
      style={{ color: agent.color, background: owner.live ? agent.soft : undefined, borderColor: owner.live ? undefined : agent.color }}
    >
      <AgentGlyph agent={owner.agent} className="size-3.5" />
      <span className="sr-only">{owner.live ? "Run by" : "Proposed for"} {agent.name}</span>
    </span>
  );
}
