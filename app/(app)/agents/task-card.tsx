import Link from "next/link";
import type { CSSProperties } from "react";
import type { AgentTask, ProjectRef } from "@/lib/my-agents/board";
import { agentByKey } from "@/lib/my-agents/roster";
import { AgentGlyph } from "@/components/agents/agent-glyph";
import { cn } from "@/lib/utils";

export function TaskCard({ task, projects, index = 0, emphasis = false }: { task: AgentTask; projects: ProjectRef[]; index?: number; emphasis?: boolean }) {
  const agent = task.toKey ? agentByKey(task.toKey) : null;
  const from = task.fromKey ? agentByKey(task.fromKey) : null;
  const color = agent?.color ?? "var(--muted-soft)";
  const done = task.lane === "done";
  return (
    <li
      className={cn(
        "fx-rise ag-lift relative overflow-hidden rounded-xl border bg-surface py-3 pl-4 pr-3",
        emphasis ? "border-caramel/50 shadow-[0_6px_20px_-12px_rgba(143,90,42,0.6)]" : "border-border",
        done && "bg-surface/70"
      )}
      style={{ "--d": 80 + index * 60 } as CSSProperties}
    >
      <span aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ background: emphasis ? "var(--caramel)" : color, opacity: done ? 0.4 : 1 }} />
      <div className="flex items-center gap-2 text-xs text-muted">
        <span className="grid size-5 place-items-center rounded-md" style={{ background: agent?.soft ?? "var(--surface-sunken)", color }}>
          <AgentGlyph agent={task.toKey} className="size-3.5" strokeWidth={2} />
        </span>
        <span className="font-semibold text-foreground">{agent?.name ?? (task.to || "Unassigned")}</span>
        <span className="font-mono text-[11px] text-muted-soft">{task.id}</span>
        {task.priority && (
          <span
            className={cn(
              "ml-auto rounded px-1.5 py-px text-[10px] font-bold tracking-wider",
              task.priority === "P1" ? "bg-foreground text-background" : task.priority === "P2" ? "bg-surface-sunken text-foreground" : "text-muted-soft"
            )}
          >
            {task.priority}
          </span>
        )}
      </div>

      <p className={cn("mt-2 text-sm leading-snug", done && "text-muted line-through decoration-border-strong")}>{task.task}</p>

      {task.result && (task.lane === "needs_you" || done) && (
        <p className={cn("mt-1.5", task.lane === "needs_you" ? "text-sm font-medium text-foreground" : "text-xs text-muted")}>{task.result}</p>
      )}

      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
        {task.needsYes && <span className="rounded-full bg-warning-soft px-2 py-px font-semibold text-warning">Needs your yes</span>}
        {task.from && (
          <span className="inline-flex items-center gap-1">
            <span className="size-1.5 rounded-full" style={{ background: from?.color ?? "var(--foreground)" }} aria-hidden />
            {task.from}
            <svg viewBox="0 0 12 8" className="h-2 w-3" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden>
              <path d="M0 4h10M7 1l3 3-3 3" />
            </svg>
            {agent?.name ?? task.to}
          </span>
        )}
        {task.due && <span>Due {task.due}</span>}
        {task.parentId && <span>Part of {task.parentId}</span>}
        {projects.map((p) => (
          <Link key={p.id} href={`/projects/${p.id}`} className="rounded-full bg-surface-sunken px-2 py-px text-foreground hover:bg-accent-soft">
            {p.name}
          </Link>
        ))}
        {task.outputLink && (
          <a href={task.outputLink} target="_blank" rel="noopener noreferrer" className="font-medium text-accent underline underline-offset-2">
            Open result
          </a>
        )}
      </div>
    </li>
  );
}
