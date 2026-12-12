import Link from "next/link";
import type { ReactNode } from "react";
import { groupBoard, linkProjects, loadByAgent, type AgentTask, type ProjectRef } from "@/lib/my-agents/board";
import { AGENT_ROSTER, agentKeyFor } from "@/lib/my-agents/roster";
import { STATUS_META } from "@/lib/project-health";
import { AgentLogo } from "@/components/agents/agent-glyph";
import { PageHeader, Stat } from "@/components/layout/page-header";
import { ViewTabs } from "@/components/layout/view-tabs";
import { cn } from "@/lib/utils";
import { AgentCard } from "./agent-card";
import { TaskCard } from "./task-card";
import { HandOffButton } from "./hand-off-form";
import { ContextSyncButton } from "./context-sync-button";
import type { AgentsData } from "./load";

/** How many cards a column shows before the rest fold away, so the board stays short. */
const SHOWN = 3;

export type AgentsViewProps = AgentsData;

const ghostButton =
  "press inline-flex min-h-11 items-center rounded-full border border-border-strong px-4 text-sm transition-colors hover:bg-foreground/5";

/**
 * My agents: who's on what and what needs your yes. One page, five views, so nothing has to scroll forever:
 * the team, the work, what's up for grabs, what runs by itself, and the notes agents read.
 */
export function AgentsView({
  tasks,
  projects,
  slipping,
  runs,
  jobs,
  autopilot,
  pendingDrafts,
  spend,
  spendCap,
  shipped,
  sheetLink,
  disabledReason,
  demo,
}: AgentsViewProps) {
  const board = groupBoard(tasks);
  const load = loadByAgent(tasks);
  const projectsFor = (t: AgentTask) => linkProjects(t, projects);

  const working = AGENT_ROSTER.filter((a) => load[a.key].running > 0).length;
  const queued = board.open.length;
  const approvals = board.needs_you.length + pendingDrafts;
  const grabs = board.idea.length + slipping.length;
  const headline =
    approvals > 0
      ? `${approvals} ${approvals === 1 ? "thing is" : "things are"} waiting on your yes.`
      : working > 0
        ? "Nothing needs you right now."
        : "The team is resting.";

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        eyebrow={demo ? "Your agent team · demo data" : "Your agent team"}
        title="My agents"
        summary={`${headline} ${working} of ${AGENT_ROSTER.length} agents working, ${queued} ${queued === 1 ? "task" : "tasks"} queued.`}
        actions={
          <>
            <Link href="/agents/guidelines" className={ghostButton}>
              How they work
            </Link>
            {sheetLink && (
              <a href={sheetLink} target="_blank" rel="noopener noreferrer" className={ghostButton}>
                Open the sheet
              </a>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Waiting on you" value={approvals} alert={approvals > 0} sub={pendingDrafts ? `incl. ${pendingDrafts} outreach ${pendingDrafts === 1 ? "draft" : "drafts"}` : "agent rows"} href="#work" />
        <Stat label="Running" value={board.running.length} sub={`${working} ${working === 1 ? "agent" : "agents"} busy`} href="#work" />
        <Stat label="Up for grabs" value={grabs} sub="ideas and slipping projects" href="#grabs" />
        <Stat label="AI spend, 24h" value={`$${spend.toFixed(2)}`} sub={`of $${spendCap.toFixed(2)} a day`} alert={spend > spendCap * 0.85} href="#autopilot" />
      </div>

      <div className="mt-5">
        <HandOffButton projects={projects} disabledReason={disabledReason} hint="One task per line. Each goes to the agent that fits best." />
      </div>

      {demo && (
        <p className="mt-5 flex items-start gap-3 rounded-2xl border border-dashed border-border-strong px-4 py-3 text-sm text-muted">
          <span className="mt-0.5 rounded-md bg-accent-soft px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent">Demo</span>
          <span>These rows are made up so you can see the layout. {demo.reason}</span>
        </p>
      )}

      <ViewTabs
        label="Agent views"
        className="mt-7"
        views={[
          {
            id: "team",
            label: "Team",
            content: (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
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
            ),
          },
          {
            id: "work",
            label: "Work",
            badge: approvals || undefined,
            content: (
              <div className="space-y-4">
                {(board.needs_you.length > 0 || pendingDrafts > 0) && (
                  <section className="rounded-2xl border border-caramel/40 bg-surface p-4 sm:p-5">
                    <div className="flex items-center gap-2">
                      <span className="size-2 rounded-full bg-caramel" aria-hidden />
                      <h2 className="text-sm font-semibold">Waiting on you</h2>
                      <span className="ml-auto text-xs tabular-nums text-muted">{approvals}</span>
                    </div>
                    <ul className="mt-3 grid gap-2 md:grid-cols-2">
                      {board.needs_you.map((t, i) => (
                        <TaskCard key={`${t.id}-${t.created}`} task={t} projects={projectsFor(t)} index={i} emphasis />
                      ))}
                      {pendingDrafts > 0 && (
                        <li>
                          <Link
                            href="/outreach"
                            className="press group flex h-full items-center gap-3 rounded-xl border border-caramel/50 bg-surface px-4 py-3 text-sm transition-colors hover:bg-accent-soft/50"
                          >
                            <span className="min-w-0 flex-1">
                              <span className="block font-medium">
                                {pendingDrafts} outreach {pendingDrafts === 1 ? "draft" : "drafts"} to review
                              </span>
                              <span className="block text-xs text-muted">Nothing goes out until you approve it</span>
                            </span>
                            <Chevron />
                          </Link>
                        </li>
                      )}
                    </ul>
                  </section>
                )}
                <div className="grid gap-3 lg:grid-cols-3">
                  <Column title="Queued" hint="Nothing waiting to be picked up." tasks={board.open} projectsFor={projectsFor} dot="bg-muted-soft" />
                  <Column title="Running" hint="No agent is on a task right now." tasks={board.running} projectsFor={projectsFor} dot="bg-success" />
                  <Column title="Done lately" hint="Finished tasks show here." tasks={board.done} projectsFor={projectsFor} dot="bg-foreground/60" />
                </div>
              </div>
            ),
          },
          {
            id: "grabs",
            label: "Up for grabs",
            badge: grabs || undefined,
            content: (
              <Panel title="Up for grabs" lead="Ideas you parked and slipping projects with no agent on them. Hand one off above to get it moving.">
                {grabs === 0 ? (
                  <Empty>Nothing parked and nothing slipping.</Empty>
                ) : (
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {board.idea.map((t) => (
                      <li key={`${t.id}-${t.created}`} className="flex items-start gap-3 rounded-2xl bg-background/70 p-3">
                        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent" aria-hidden>
                          <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                            <path d="M8 1.5a4.5 4.5 0 0 0-2.5 8.2V11h5V9.7A4.5 4.5 0 0 0 8 1.5ZM6 13.5h4" />
                          </svg>
                        </span>
                        <span className="text-sm">
                          {t.task}
                          <span className="block text-xs text-muted">Idea, not started</span>
                        </span>
                      </li>
                    ))}
                    {slipping.map((p) => (
                      <li key={p.id}>
                        <Link
                          href={`/projects/${p.id}`}
                          className="press group flex h-full items-start gap-3 rounded-2xl bg-background/70 p-3 transition-colors hover:bg-accent-soft/50"
                        >
                          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-surface" aria-hidden>
                            <span className={cn("size-2.5 rounded-full", STATUS_META[p.status].dot)} />
                          </span>
                          <span className="min-w-0 flex-1 text-sm">
                            <span className="font-medium">{p.name}</span>
                            <span className={cn("block text-xs", STATUS_META[p.status].text)}>{STATUS_META[p.status].label}, no agent on it</span>
                          </span>
                          <Chevron />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Panel>
            ),
          },
          {
            id: "autopilot",
            label: "Autopilot",
            content: (
              <div className="grid gap-3 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
                <Panel title="Today, on autopilot" lead="What runs by itself every day, in your time.">
                  <ol className="relative space-y-4 pl-6 before:absolute before:inset-y-1 before:left-[7px] before:w-px before:bg-border-strong">
                    {autopilot.map((j) => (
                      <li key={j.name} className="relative">
                        <span className="absolute -left-6 top-1 size-[15px] rounded-full border-2 border-surface bg-caramel" aria-hidden />
                        <p className="font-mono text-xs text-muted">{j.time}</p>
                        <p className="text-sm">{j.name}</p>
                      </li>
                    ))}
                  </ol>
                  <p className="mt-5 text-xs font-semibold uppercase tracking-[0.14em] text-muted-soft">Agent check-ins</p>
                  <ul className="mt-2 divide-y divide-border">
                    {jobs
                      .filter((j) => j.utcMinutes == null)
                      .map((j) => {
                        const key = agentKeyFor(j.who);
                        return (
                          <li key={j.name} className="flex items-center gap-3 py-2.5">
                            {key && <AgentLogo agent={key} shape="circle" className="size-7 shrink-0" />}
                            <span className="min-w-0 flex-1 text-sm leading-snug">
                              {j.who}
                              <span className="block text-xs text-muted">{j.when}</span>
                            </span>
                          </li>
                        );
                      })}
                  </ul>
                </Panel>
                <div className="space-y-3">
                  <Panel title="Shipped this week" lead="From the nightly summary.">
                    {shipped.length === 0 ? (
                      <Empty>The summary lands after tonight&apos;s digest.</Empty>
                    ) : (
                      <ul className="space-y-2 text-sm">
                        {shipped.map((s) => (
                          <li key={s.title}>
                            <span className="font-medium">{s.title}</span>
                            <span className="text-muted"> · {s.line}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Panel>
                  <Panel title="Ran in the last day" lead={`App AI spend: $${spend.toFixed(2)} of $${spendCap.toFixed(2)}.`}>
                    <div className="h-1.5 overflow-hidden rounded-full bg-surface-sunken" aria-hidden>
                      <div
                        className={cn("h-full rounded-full", spend > spendCap * 0.85 ? "bg-[color:var(--danger)]" : "bg-caramel")}
                        style={{ width: `${Math.max(2, Math.min(1, spendCap > 0 ? spend / spendCap : 0) * 100)}%` }}
                      />
                    </div>
                    {runs.length === 0 ? (
                      <p className="mt-3 text-sm text-muted">Nothing ran in the last 24 hours.</p>
                    ) : (
                      <ul className="mt-3 flex flex-wrap gap-1.5">
                        {runs.map((r) => (
                          <li key={r.id} className="rounded-full bg-background px-2.5 py-1 text-xs">
                            {r.agent} <span className="text-muted">· {r.status}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Panel>
                </div>
              </div>
            ),
          },
          {
            id: "cheat-sheets",
            label: "Cheat sheets",
            content: (
              <Panel
                title="Project cheat sheets"
                lead="Before an agent starts, it reads a one-line note on the project: what it is, when it's due, where it stands and the next step. Update them after you change a project."
              >
                <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-background/70 p-4">
                  <div className="flex -space-x-2" aria-hidden>
                    {AGENT_ROSTER.map((a) => (
                      <AgentLogo key={a.key} agent={a.key} shape="circle" className="size-8 rounded-full ring-2 ring-surface" />
                    ))}
                  </div>
                  <p className="min-w-0 flex-1 text-sm text-muted">
                    {projects.length} {projects.length === 1 ? "project" : "projects"}. All {AGENT_ROSTER.length} agents read the same notes.
                  </p>
                  <ContextSyncButton disabled={Boolean(disabledReason)} />
                </div>
              </Panel>
            ),
          },
        ]}
      />
    </div>
  );
}

function Panel({ title, lead, children }: { title: string; lead: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl border border-border bg-surface p-5 sm:p-6">
      <h2 className="text-2xl leading-none">{title}</h2>
      <p className="mt-1.5 text-sm text-muted">{lead}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-border-strong px-4 py-8 text-center text-sm text-muted">{children}</p>;
}

function Column({
  title,
  hint,
  tasks,
  projectsFor,
  dot,
}: {
  title: string;
  hint: string;
  tasks: AgentTask[];
  projectsFor: (t: AgentTask) => ProjectRef[];
  dot: string;
}) {
  const shown = tasks.slice(0, SHOWN);
  const rest = tasks.slice(SHOWN);
  return (
    <section className="flex flex-col rounded-2xl border border-border bg-surface-sunken/40 p-3">
      <div className="flex items-center gap-2 px-1 pb-3 pt-1">
        <span className={cn("size-2 rounded-full", dot)} aria-hidden />
        <h3 className="text-sm font-semibold">{title}</h3>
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
              <summary className="press cursor-pointer list-none rounded-lg px-2 py-1.5 text-center text-xs font-medium text-muted transition-colors hover:bg-surface hover:text-foreground [&::-webkit-details-marker]:hidden">
                <span className="group-open:hidden">Show {rest.length} more</span>
                <span className="hidden group-open:inline">Show fewer</span>
              </summary>
              <ul className="panel-in mt-2 space-y-2">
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

function Chevron() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="mt-0.5 size-4 shrink-0 text-muted transition-transform duration-200 group-hover:translate-x-0.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden
    >
      <path d="M6 3.5 10.5 8 6 12.5" />
    </svg>
  );
}
