import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { NAV_GROUPS } from "@/components/layout/nav-items";
import { NavIcon } from "@/components/layout/nav-icon";
import type { RecoveryState } from "@/lib/fitness-insights";
import type { BodyStats } from "@/lib/body";

export interface HomeViewProps {
  firstName?: string;
  now: Date;
  timezone: string;
  dueToday: number;
  overdue: number;
  nextEvent: { title: string; startAt: Date } | null;
  eventsLeft: number;
  recovery: RecoveryState;
  body: BodyStats;
  /** Null counts mean the agent sheet couldn't be read. */
  agents: { needsYou: number | null; working: number | null; pendingDrafts: number };
}

const RECOVERY_WORD: Record<RecoveryState, string> = {
  primed: "Well recovered",
  steady: "Steady",
  strained: "Take it easy",
  unknown: "No data yet",
};

function zoned(timezone: string, options: Intl.DateTimeFormatOptions) {
  try {
    return new Intl.DateTimeFormat("en-US", { ...options, timeZone: timezone });
  } catch {
    return new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" });
  }
}

/** Home: where things stand in four tiles, then a map of every page. Fits on one screen. */
export function HomeView({ firstName, now, timezone, dueToday, overdue, nextEvent, eventsLeft, recovery, body, agents }: HomeViewProps) {
  const hour = Number(zoned(timezone, { hour: "numeric", hour12: false }).format(now)) % 24;
  const greeting = hour < 5 ? "Good night" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const dateLine = zoned(timezone, { weekday: "long", month: "long", day: "numeric" }).format(now);
  const time = (d: Date) => zoned(timezone, { hour: "numeric", minute: "2-digit" }).format(d);

  const approvals = (agents.needsYou ?? 0) + agents.pendingDrafts;
  const summary = [
    dueToday + overdue > 0
      ? `${dueToday + overdue} ${dueToday + overdue === 1 ? "task needs" : "tasks need"} you today`
      : "Nothing due today",
    approvals > 0 ? `${approvals} waiting on your yes` : null,
    nextEvent ? `next up at ${time(nextEvent.startAt)}` : null,
  ]
    .filter(Boolean)
    .join(", ");

  const weight =
    body.weightKg != null
      ? `${body.weightKg.toFixed(1)} kg${body.weekChangeKg != null ? ` · ${body.weekChangeKg > 0 ? "+" : ""}${body.weekChangeKg.toFixed(1)} this week` : ""}`
      : "No weigh-ins yet";

  return (
    <div className="mx-auto w-full max-w-6xl">
      <header id="start" className="scroll-mt-24">
        <p className="eyebrow">{dateLine}</p>
        <h1 className="mt-1 font-serif text-4xl leading-[1.02] sm:text-5xl">
          {greeting}
          {firstName ? `, ${firstName}` : ""}
        </h1>
        <p className="mt-3 text-[15px] text-muted sm:text-base">{summary}.</p>
      </header>

      <section aria-label="Right now" className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile
          href="/today"
          icon="today"
          label="Today"
          value={dueToday + overdue}
          alert={overdue > 0}
          line={overdue > 0 ? `${overdue} overdue, ${dueToday} due today` : dueToday > 0 ? "due today" : "You're clear"}
        />
        <Tile
          href="/calendar"
          icon="calendar"
          label="Next up"
          value={nextEvent ? time(nextEvent.startAt) : "–"}
          line={nextEvent ? `${nextEvent.title}${eventsLeft > 1 ? ` · ${eventsLeft - 1} more today` : ""}` : "Nothing else today"}
        />
        <Tile
          href="/agents"
          icon="agents"
          label="Agents"
          value={agents.needsYou == null ? "–" : approvals}
          alert={approvals > 0}
          line={
            agents.needsYou == null
              ? "Couldn't read the agent sheet"
              : approvals > 0
                ? `waiting on your yes${agents.working ? `, ${agents.working} working` : ""}`
                : agents.working
                  ? `${agents.working} working, nothing to approve`
                  : "Nothing to approve"
          }
        />
        <Tile
          href="/fitness"
          icon="fitness"
          label="Body"
          value={RECOVERY_WORD[recovery]}
          small
          alert={recovery === "strained"}
          line={weight}
        />
      </section>

      <section aria-labelledby="where-to" className="mt-9">
        <h2 id="where-to" className="eyebrow">
          Where to
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {NAV_GROUPS.filter((g) => g.label !== "Start").map((group) => (
            <div
              key={group.label}
              id={group.label.toLowerCase()}
              className="scroll-mt-24 rounded-3xl border border-border bg-surface p-2 target:border-caramel/60"
            >
              <div className="px-3 pb-1 pt-2.5">
                <h3 className="text-xl leading-none">{group.label}</h3>
                <p className="mt-1 text-xs text-muted">{group.hint}</p>
              </div>
              <ul>
                {group.items.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="press group flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors hover:bg-accent-soft/60 focus-visible:bg-accent-soft/60"
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-background text-accent transition-colors group-hover:bg-surface">
                        <NavIcon icon={item.icon} className="size-[18px]" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold leading-tight">{item.label}</span>
                        <span className="block truncate text-xs text-muted">{item.blurb}</span>
                      </span>
                      <Arrow />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Tile({
  href,
  icon,
  label,
  value,
  line,
  alert = false,
  small = false,
}: {
  href: string;
  icon: Parameters<typeof NavIcon>[0]["icon"];
  label: string;
  value: ReactNode;
  line: string;
  alert?: boolean;
  small?: boolean;
}) {
  return (
    <Link
      href={href}
      className="press lift group flex min-h-[8.5rem] flex-col rounded-3xl border border-border bg-surface p-4 transition-colors hover:border-border-strong sm:p-5"
    >
      <span className="flex items-center justify-between text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <NavIcon icon={icon} className="size-4 text-accent" />
          {label}
        </span>
        <Arrow />
      </span>
      <span
        className={cn(
          "mt-auto block pt-3 leading-none",
          small ? "text-lg font-semibold sm:text-xl" : "font-mono text-3xl font-medium tabular-nums sm:text-4xl",
          alert && "text-accent"
        )}
      >
        {value}
      </span>
      <span className="mt-1.5 line-clamp-2 text-xs text-muted">{line}</span>
    </Link>
  );
}

function Arrow() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="size-3.5 shrink-0 text-muted-soft transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-accent"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 8h10M9 4l4 4-4 4" />
    </svg>
  );
}
