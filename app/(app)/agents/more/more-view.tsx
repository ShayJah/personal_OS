import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { STATUS_META } from "@/lib/project-health";
import { groupBoard } from "@/lib/my-agents/board";
import { agentByKey, agentKeyFor } from "@/lib/my-agents/roster";
import { AgentLogo } from "@/components/agents/agent-glyph";
import { cn } from "@/lib/utils";
import { ContextSyncButton } from "../context-sync-button";
import { HandOffButton } from "../hand-off-form";
import type { AgentsData } from "../load";

function Block({ id, title, lead, children, right }: { id: string; title: string; lead: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 rounded-3xl border border-border bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-xl">
          <h2 className="text-3xl">{title}</h2>
          <p className="mt-1 text-sm text-muted">{lead}</p>
        </div>
        {right}
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

/** The parts of the agents page that are useful now and then: parked work, the schedule, and the notes agents read. */
export function MoreView({ tasks, projects, slipping, runs, jobs, disabledReason, demo }: AgentsData) {
  const board = groupBoard(tasks);
  const back = demo ? "/agents?demo=1" : "/agents";

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      <div className="fx-rise">
        <Link href={back} className="inline-flex items-center gap-1 text-sm text-muted transition hover:text-foreground">
          <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <path d="M10 3.5 5.5 8l4.5 4.5" />
          </svg>
          My agents
        </Link>
        <h1 className="mt-2 text-5xl sm:text-6xl">Behind the scenes</h1>
        <p className="mt-2 max-w-xl text-muted">Work nobody has picked up yet, what runs on a schedule, and the short notes your agents read before they start.</p>
      </div>

      <Block
        id="up-for-grabs"
        title="Up for grabs"
        lead="Ideas you parked and projects that are slipping with no agent on them. Hand one off to get it moving."
        right={<HandOffButton projects={projects} disabledReason={disabledReason} />}
      >
        {board.idea.length === 0 && slipping.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border-strong px-4 py-8 text-center text-sm text-muted">Nothing parked and nothing slipping.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {board.idea.map((t, i) => (
              <li key={t.id} className="fx-rise flex items-start gap-3 rounded-2xl bg-surface-sunken/60 p-3" style={{ "--d": 60 + i * 50 } as CSSProperties}>
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent" aria-hidden>
                  <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M8 1.5a4.5 4.5 0 0 0-2.5 8.2V11h5V9.7A4.5 4.5 0 0 0 8 1.5ZM6 13.5h4" strokeLinecap="round" />
                  </svg>
                </span>
                <span className="text-sm">
                  {t.task}
                  <span className="block text-xs text-muted">Idea, not started</span>
                </span>
              </li>
            ))}
            {slipping.map((p, i) => (
              <li key={p.id} className="fx-rise flex items-start gap-3 rounded-2xl bg-surface-sunken/60 p-3" style={{ "--d": 60 + (board.idea.length + i) * 50 } as CSSProperties}>
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-surface" aria-hidden>
                  <span className={cn("size-2.5 rounded-full", STATUS_META[p.status].dot)} />
                </span>
                <span className="text-sm">
                  <Link href={`/projects/${p.id}`} className="font-medium underline underline-offset-2">
                    {p.name}
                  </Link>
                  <span className={cn("block text-xs", STATUS_META[p.status].text)}>{STATUS_META[p.status].label}, no agent on it</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Block>

      <Block
        id="schedule"
        title="On a schedule"
        lead="These run by themselves at the same time every day, like repeating events on your calendar. Times are in UTC."
        right={
          <Link href="/calendar" className="inline-flex min-h-11 items-center rounded-full border border-border-strong px-4 text-sm transition hover:bg-foreground/5">
            Open calendar
          </Link>
        }
      >
        <ul className="divide-y divide-border rounded-2xl border border-border">
          {jobs.map((j, i) => {
            const key = agentKeyFor(j.who);
            return (
              <li key={j.name} className="fx-rise flex items-center gap-3 px-3 py-2.5" style={{ "--d": 60 + i * 40 } as CSSProperties}>
                {key ? (
                  <AgentLogo agent={key} shape="circle" className="size-7 shrink-0" />
                ) : (
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-surface-sunken text-[10px] font-bold text-muted" aria-hidden>
                    OS
                  </span>
                )}
                <span className="min-w-0 flex-1 text-sm leading-snug">
                  {j.name}
                  <span className="block text-xs text-muted">{key ? agentByKey(key).name : "This app"}</span>
                </span>
                <span className="shrink-0 rounded-full bg-surface-sunken px-2.5 py-1 text-xs tabular-nums text-muted">{j.when.replace(/^Daily at /, "")}</span>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-xs font-semibold uppercase tracking-[0.14em] text-muted-soft">Ran in the last 24 hours</p>
        {runs.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Nothing ran in the last 24 hours.</p>
        ) : (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {runs.map((r) => (
              <li key={r.id} className="rounded-full bg-surface-sunken px-2.5 py-1 text-xs">
                {r.agent} <span className="text-muted">· {r.status}</span>
              </li>
            ))}
          </ul>
        )}
      </Block>

      <Block
        id="project-notes"
        title="Project notes for agents"
        lead="Before an agent starts a task, it reads a one-line note about the project: what it is, when it's due, where it stands and the next step. That keeps every task small. Update the notes after you change a project."
      >
        <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-surface-sunken/60 p-4">
          <div className="flex -space-x-2" aria-hidden>
            {(["claude", "instinct", "muse", "gemini"] as const).map((k) => (
              <AgentLogo key={k} agent={k} shape="circle" className="size-8 rounded-full ring-2 ring-surface" />
            ))}
          </div>
          <p className="min-w-0 flex-1 text-sm text-muted">{projects.length} projects. All four agents read the same notes.</p>
          <ContextSyncButton disabled={Boolean(disabledReason)} />
        </div>
      </Block>
    </div>
  );
}
