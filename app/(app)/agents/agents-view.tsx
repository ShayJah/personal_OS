import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { groupBoard, linkProjects, loadByAgent, type AgentTask, type ProjectRef } from "@/lib/my-agents/board";
import { AGENT_ROSTER } from "@/lib/my-agents/roster";
import { TeamOrbit } from "@/components/agents/team-orbit";
import { CountUp } from "@/components/fitness/count-up";
import { cn } from "@/lib/utils";
import { AgentCard } from "./agent-card";
import { TaskCard } from "./task-card";
import { HandOffButton } from "./hand-off-form";
import type { AgentsData } from "./load";

/** How many cards a column shows before the rest fold away, so the board stays short. */
const SHOWN = 3;

export type AgentsViewProps = AgentsData;

function Stat({ value, label, tone, delay }: { value: number; label: string; tone?: string; delay: number }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 backdrop-blur-sm">
      <p className="font-serif text-4xl font-extrabold leading-none tabular-nums" style={{ color: tone ?? "var(--oat-on-night)" }}>
        <CountUp value={value} delay={delay} duration={900} />
      </p>
      <p className="mt-1.5 text-[11px] uppercase tracking-[0.14em] text-[color:var(--oat-on-night)]/55">{label}</p>
    </div>
  );
}

function SectionHead({ title, hint, right }: { title: string; hint?: string; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-3xl">{title}</h2>
        {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
      </div>
      {right}
    </div>
  );
}

function Column({
  title,
  hint,
  tasks,
  projectsFor,
  dot,
  live = false,
}: {
  title: string;
  hint: string;
  tasks: AgentTask[];
  projectsFor: (t: AgentTask) => ProjectRef[];
  dot: string;
  live?: boolean;
}) {
  const shown = tasks.slice(0, SHOWN);
  const rest = tasks.slice(SHOWN);
  return (
    <section className="relative flex flex-col rounded-2xl border border-border bg-surface-sunken/45 p-3">
      {live && tasks.length > 0 && <span aria-hidden className="ag-shimmer absolute inset-x-4 top-0 h-px" />}
      <div className="flex items-center gap-2 px-1 pb-3 pt-1">
        <span className={cn("size-2 rounded-full", dot, live && tasks.length > 0 && "fx-ping")} aria-hidden />
        <p className="text-sm font-semibold">{title}</p>
        <span className="ml-auto rounded-full bg-surface px-2 py-0.5 text-xs tabular-nums text-muted">{tasks.length}</span>
      </div>
      {tasks.length === 0 ? (
        <p className="grid flex-1 place-items-center rounded-xl border border-dashed border-border-strong px-3 py-6 text-center text-sm text-muted">{hint}</p>
      ) : (
        <>
          <ul className="space-y-2">
            {shown.map((t, i) => (
              <TaskCard key={`${t.id}-${t.created}`} task={t} projects={projectsFor(t)} index={i} />
            ))}
          </ul>
          {rest.length > 0 && (
            <details className="group mt-2">
              <summary className="cursor-pointer list-none rounded-lg px-2 py-1.5 text-center text-xs font-medium text-muted transition hover:bg-surface hover:text-foreground [&::-webkit-details-marker]:hidden">
                <span className="group-open:hidden">Show {rest.length} more</span>
                <span className="hidden group-open:inline">Show fewer</span>
              </summary>
              <ul className="mt-2 space-y-2">
                {rest.map((t, i) => (
                  <TaskCard key={`${t.id}-${t.created}`} task={t} projects={projectsFor(t)} index={i} />
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </section>
  );
}

export function AgentsView({ tasks, projects, slipping, jobs, sheetLink, disabledReason, demo }: AgentsViewProps) {
  const board = groupBoard(tasks);
  const load = loadByAgent(tasks);
  const projectsFor = (t: AgentTask) => linkProjects(t, projects);

  const working = AGENT_ROSTER.filter((a) => load[a.key].running > 0).length;
  const queued = board.open.length + board.idea.length;
  const headline =
    board.needs_you.length > 0
      ? `${board.needs_you.length} ${board.needs_you.length === 1 ? "thing needs" : "things need"} you`
      : working > 0
        ? "Nothing needs you right now"
        : "The team is resting";
  const subline = `${working} of ${AGENT_ROSTER.length} agents working, ${queued} ${queued === 1 ? "task" : "tasks"} queued.`;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-10">
      {/* Hero: the team at a glance. */}
      <section className="ag-hero relative isolate overflow-hidden rounded-[1.75rem] bg-night text-[color:var(--oat-on-night)] shadow-[0_30px_60px_-30px_rgba(29,22,18,0.7)]">
        <div className="grid items-center gap-6 p-6 sm:p-8 lg:grid-cols-[1.05fr_1fr] lg:gap-2 lg:p-10">
          <div className="relative z-10">
            <p className="fx-rise flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[color:var(--oat-on-night)]/60">
              <span className={cn("size-1.5 rounded-full", demo ? "bg-[color:var(--violet-bright)]" : "fx-ping bg-[color:var(--success-bright)]")} aria-hidden />
              {demo ? "Demo data" : "Agent team · live from the bridge sheet"}
            </p>
            <h1 className="fx-rise mt-4 text-6xl sm:text-7xl" style={{ "--d": 60 } as CSSProperties}>
              My agents
            </h1>
            <p className="fx-rise mt-4 text-xl font-medium" style={{ "--d": 120 } as CSSProperties}>
              {headline}
            </p>
            <p className="fx-rise mt-1 text-sm text-[color:var(--oat-on-night)]/60" style={{ "--d": 160 } as CSSProperties}>
              {subline}
            </p>

            <div className="fx-rise mt-7 grid grid-cols-2 gap-2.5 sm:grid-cols-4" style={{ "--d": 220 } as CSSProperties}>
              <Stat value={board.running.length} label="Running" tone="var(--success-bright)" delay={250} />
              <Stat value={queued} label="Queued" delay={330} />
              <Stat value={board.needs_you.length} label="Need you" tone={board.needs_you.length ? "var(--accent-bright)" : undefined} delay={410} />
              <Stat value={board.done.length} label="Done lately" delay={490} />
            </div>

            <div className="fx-rise mt-6 flex flex-wrap items-center gap-2 text-sm" style={{ "--d": 300 } as CSSProperties}>
              <HandOffButton projects={projects} disabledReason={disabledReason} onDark />
              <Link href="/agents/guidelines" className="inline-flex min-h-11 items-center rounded-full border border-white/20 px-4 transition hover:border-white/50 hover:bg-white/5">
                How they work
              </Link>
              {sheetLink && (
                <a
                  href={sheetLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center rounded-full border border-white/20 px-4 transition hover:border-white/50 hover:bg-white/5"
                >
                  Open the sheet
                </a>
              )}
            </div>
          </div>

          <div className="relative z-10 mx-auto w-full max-w-[26rem]">
            <TeamOrbit agents={AGENT_ROSTER.map((profile) => ({ profile, load: load[profile.key] }))} className="h-auto w-full overflow-visible" />
          </div>
        </div>
      </section>

      {demo && (
        <div className="fx-rise flex items-start gap-3 rounded-2xl border border-dashed border-border-strong bg-surface/60 px-4 py-3 text-sm">
          <span className="mt-0.5 rounded-md bg-violet-soft px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-violet">Demo</span>
          <p className="text-muted">
            These rows are made up so you can see the layout. {demo.reason}
          </p>
        </div>
      )}

      {/* The team. */}
      <section className="space-y-4">
        <SectionHead title="The team" hint="Each agent's lane, what it's on and how full its plate is." />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {AGENT_ROSTER.map((a, i) => (
            <AgentCard
              key={a.key}
              agent={a}
              load={load[a.key]}
              now={board.running.find((t) => t.toKey === a.key)}
              next={board.open.find((t) => t.toKey === a.key)}
              index={i}
            />
          ))}
        </div>
      </section>

      {/* The flow of work. */}
      <section className="space-y-4">
        <SectionHead title="The work" hint="Each card is one task. It moves left to right as an agent picks it up and finishes it." />

        {board.needs_you.length > 0 && (
          <div className="relative overflow-hidden rounded-2xl border border-caramel/40 bg-gradient-to-br from-warning-soft/80 to-surface p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <span className="fx-ping size-2 rounded-full bg-caramel" aria-hidden />
              <p className="text-sm font-semibold">Waiting on you</p>
              <span className="ml-auto text-xs text-muted">{board.needs_you.length}</span>
            </div>
            <ul className="mt-3 grid gap-2 md:grid-cols-2">
              {board.needs_you.map((t, i) => (
                <TaskCard key={`${t.id}-${t.created}`} task={t} projects={projectsFor(t)} index={i} emphasis />
              ))}
            </ul>
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-3">
          <Column title="Queued" hint="Nothing waiting to be picked up." tasks={board.open} projectsFor={projectsFor} dot="bg-muted-soft" />
          <Column title="Running" hint="No agent is working on a row right now." tasks={board.running} projectsFor={projectsFor} dot="bg-success" live />
          <Column title="Done lately" hint="Finished rows show here." tasks={board.done} projectsFor={projectsFor} dot="bg-foreground" />
        </div>
      </section>

      {/* What used to crowd this page now has its own. */}
      <section className="grid gap-3 sm:grid-cols-2">
        <MoreLink
          href={demo ? "/agents/more?demo=1#up-for-grabs" : "/agents/more#up-for-grabs"}
          title="Up for grabs"
          count={board.idea.length + slipping.length}
          text={
            board.idea.length + slipping.length === 0
              ? "No parked ideas or slipping projects."
              : `${board.idea.length} ${board.idea.length === 1 ? "idea" : "ideas"} and ${slipping.length} slipping ${slipping.length === 1 ? "project" : "projects"} no agent is on yet.`
          }
          tone="var(--accent)"
        />
        <MoreLink
          href={demo ? "/agents/more?demo=1#schedule" : "/agents/more#schedule"}
          title="On a schedule"
          count={jobs.length}
          text="Check-ins and syncs that run by themselves, like repeating calendar events."
          tone="var(--success)"
        />
      </section>
    </div>
  );
}

function MoreLink({ href, title, count, text, tone }: { href: string; title: string; count: number; text: string; tone: string }) {
  return (
    <Link
      href={href}
      className="ag-lift group flex items-center gap-4 rounded-2xl border border-border bg-surface p-4 transition hover:border-border-strong"
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-xl font-serif text-xl font-extrabold tabular-nums text-white" style={{ background: tone }}>
        {count}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm text-muted">{text}</span>
      </span>
      <svg viewBox="0 0 16 16" className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
        <path d="M6 3.5 10.5 8 6 12.5" />
      </svg>
    </Link>
  );
}
