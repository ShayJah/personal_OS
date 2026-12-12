import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { STATUS_META, type ProjectStatus } from "@/lib/project-health";
import { groupBoard, linkProjects, loadByAgent, type AgentTask, type ProjectRef } from "@/lib/my-agents/board";
import { AGENT_ROSTER, agentKeyFor, agentByKey } from "@/lib/my-agents/roster";
import type { BackgroundJob } from "@/lib/my-agents/background";
import { TeamOrbit } from "@/components/agents/team-orbit";
import { CountUp } from "@/components/fitness/count-up";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { AgentCard } from "./agent-card";
import { TaskCard } from "./task-card";
import { HandOffForm } from "./hand-off-form";
import { ContextSyncButton } from "./context-sync-button";

export interface AgentsViewProps {
  tasks: AgentTask[];
  projects: ProjectRef[];
  slipping: { id: string; name: string; status: ProjectStatus }[];
  runs: { id: string; agent: string; status: string }[];
  jobs: BackgroundJob[];
  sheetLink: string | null;
  /** Why rows can't be added, or null when the hand-off form works. */
  disabledReason: string | null;
  /** Set when the page shows made-up rows instead of the sheet. */
  demo: { reason: string } | null;
}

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
  return (
    <section className="relative flex flex-col rounded-2xl border border-border bg-surface-sunken/45 p-3">
      {live && tasks.length > 0 && <span aria-hidden className="ag-shimmer absolute inset-x-4 top-0 h-px" />}
      <div className="flex items-center gap-2 px-1 pb-3 pt-1">
        <span className={cn("size-2 rounded-full", dot, live && tasks.length > 0 && "fx-ping")} aria-hidden />
        <p className="text-sm font-semibold">{title}</p>
        <span className="ml-auto rounded-full bg-surface px-2 py-0.5 text-xs tabular-nums text-muted">{tasks.length}</span>
      </div>
      {tasks.length === 0 ? (
        <p className="grid flex-1 place-items-center rounded-xl border border-dashed border-border-strong px-3 py-8 text-center text-sm text-muted">{hint}</p>
      ) : (
        <ul className="space-y-2">
          {tasks.map((t, i) => (
            <TaskCard key={`${t.id}-${t.created}`} task={t} projects={projectsFor(t)} index={i} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** Who a scheduled job belongs to, for its dot on the timeline. */
function jobColor(who: string) {
  const key = agentKeyFor(who);
  return key ? agentByKey(key).color : "var(--foreground)";
}

export function AgentsView({ tasks, projects, slipping, runs, jobs, sheetLink, disabledReason, demo }: AgentsViewProps) {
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

            <div className="fx-rise mt-6 flex flex-wrap gap-2 text-sm" style={{ "--d": 300 } as CSSProperties}>
              <Link href="/agents/guidelines" className="rounded-full bg-[color:var(--oat-on-night)] px-4 py-2 font-medium text-night transition hover:bg-white">
                Operating guidelines
              </Link>
              {sheetLink && (
                <a
                  href={sheetLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full border border-white/20 px-4 py-2 transition hover:border-white/50 hover:bg-white/5"
                >
                  Open the bridge sheet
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
        <SectionHead
          title="The flow"
          hint="Every row on the bridge sheet, from queued to done."
          right={
            <div className="flex flex-wrap gap-3 text-xs text-muted">
              {AGENT_ROSTER.map((a) => (
                <span key={a.key} className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full" style={{ background: a.color }} aria-hidden />
                  {a.name}
                </span>
              ))}
            </div>
          }
        />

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

      {/* Hand off, and what's around the edges. */}
      <section className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <HandOffForm projects={projects} disabledReason={disabledReason} />

        <div className="space-y-5">
          <Card>
            <p className="eyebrow">Could be picked up</p>
            {board.idea.length === 0 && slipping.length === 0 ? (
              <p className="mt-3 text-sm text-muted">Nothing slipping, and no ideas parked. Add a row with Type &quot;Idea&quot; to park one.</p>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {board.idea.map((t) => (
                  <li key={t.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                    <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent" aria-hidden>
                      <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <path d="M8 1.5a4.5 4.5 0 0 0-2.5 8.2V11h5V9.7A4.5 4.5 0 0 0 8 1.5ZM6 13.5h4" strokeLinecap="round" />
                      </svg>
                    </span>
                    <span className="text-sm">
                      {t.task}
                      <span className="block text-xs text-muted">Idea, nobody has started it</span>
                    </span>
                  </li>
                ))}
                {slipping.map((p) => (
                  <li key={p.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                    <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", STATUS_META[p.status].dot)} aria-hidden />
                    <span className="text-sm">
                      <Link href={`/projects/${p.id}`} className="font-medium underline underline-offset-2">
                        {p.name}
                      </Link>
                      <span className={cn("ml-2 text-xs", STATUS_META[p.status].text)}>{STATUS_META[p.status].label}</span>
                      <span className="block text-xs text-muted">No agent is on it yet.</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <p className="eyebrow">Rhythm</p>
            <p className="mt-1 text-sm text-muted">What runs without anyone asking.</p>
            <ol className="relative mt-4 space-y-3 before:absolute before:inset-y-1 before:left-[5px] before:w-px before:bg-border-strong">
              {jobs.map((j, i) => (
                <li key={j.name} className="fx-rise relative pl-6" style={{ "--d": 100 + i * 50 } as CSSProperties}>
                  <span className="absolute left-0 top-1 size-[11px] rounded-full border-2 border-surface" style={{ background: jobColor(j.who) }} aria-hidden />
                  <p className="text-sm leading-snug">{j.name}</p>
                  <p className="text-xs text-muted">{j.when}</p>
                </li>
              ))}
            </ol>
            <p className="eyebrow mt-6">App agents, last 24 hours</p>
            {runs.length === 0 ? (
              <p className="mt-2 text-sm text-muted">No runs in the last 24 hours.</p>
            ) : (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {runs.map((r) => (
                  <li key={r.id} className="rounded-full bg-surface-sunken px-2.5 py-1 text-xs">
                    {r.agent} <span className="text-muted">· {r.status}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <p className="eyebrow">Project briefs</p>
            <p className="mt-1 text-sm text-muted">
              Writes one short row per project (brief, due date, status, next step) to the sheet&apos;s Context tab. Agents read that row instead
              of a whole history, which keeps each task small and cheap.
            </p>
            <div className="mt-3">
              <ContextSyncButton disabled={Boolean(disabledReason)} />
            </div>
          </Card>
        </div>
      </section>
    </div>
  );
}
