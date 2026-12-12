import Link from "next/link";
import type { AgentTask, ProjectRef } from "@/lib/my-agents/board";
import { agentByKey } from "@/lib/my-agents/roster";

export function TaskCard({ task, projects }: { task: AgentTask; projects: ProjectRef[] }) {
  const agent = task.toKey ? agentByKey(task.toKey) : null;
  return (
    <li className="rounded-xl border border-border bg-surface p-3">
      <div className="flex items-center gap-2 text-xs text-muted">
        <span className={`size-2 rounded-full ${agent?.dot ?? "bg-muted-soft"}`} aria-hidden />
        <span className="font-medium text-foreground">{agent?.name ?? (task.to || "Unassigned")}</span>
        <span>· {task.id}</span>
        {task.priority && <span>· {task.priority}</span>}
        {task.needsYes && <span className="rounded bg-warning-soft px-1.5 text-warning">needs your yes</span>}
      </div>
      <p className="mt-1.5 text-sm">{task.task}</p>
      {task.lane === "needs_you" && task.result && <p className="mt-1 text-sm font-medium">{task.result}</p>}
      {task.lane === "done" && task.result && <p className="mt-1 text-xs text-muted">{task.result}</p>}
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
        {task.due && <span>Due {task.due}</span>}
        {task.parentId && <span>Part of {task.parentId}</span>}
        {task.from && <span>From {task.from}</span>}
        {projects.map((p) => (
          <Link key={p.id} href={`/projects/${p.id}`} className="underline">
            {p.name}
          </Link>
        ))}
        {task.outputLink && (
          <a href={task.outputLink} target="_blank" rel="noopener noreferrer" className="underline">
            Open result
          </a>
        )}
      </div>
    </li>
  );
}
