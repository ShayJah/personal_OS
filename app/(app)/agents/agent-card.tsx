import Link from "next/link";
import { areasFor } from "@/lib/my-agents/areas";
import { cn } from "@/lib/utils";
import type { CSSProperties } from "react";
import type { AgentLoad, AgentTask } from "@/lib/my-agents/board";
import type { AgentProfile } from "@/lib/my-agents/roster";
import { AgentGlyph } from "@/components/agents/agent-glyph";

function Status({ load }: { load: AgentLoad }) {
  if (load.needsYou > 0)
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-soft px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-warning">
        <span className="fx-ping size-1.5 rounded-full bg-caramel" aria-hidden />
        Needs you
      </span>
    );
  if (load.running > 0)
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-success">
        <span className="fx-ping size-1.5 rounded-full bg-success" aria-hidden />
        Working
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-sunken px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
      <span className="size-1.5 rounded-full bg-muted-soft" aria-hidden />
      Idle
    </span>
  );
}

/** Running, waiting on you, queued and done as one bar, so an agent's week reads at a glance. */
function LoadBar({ load, color }: { load: AgentLoad; color: string }) {
  const parts = [
    { key: "running", n: load.running, style: { background: color } },
    { key: "needs", n: load.needsYou, style: { background: "repeating-linear-gradient(135deg, var(--caramel) 0 4px, var(--accent-soft) 4px 8px)" } },
    { key: "open", n: load.open, style: { background: color, opacity: 0.35 } },
    { key: "done", n: load.done, style: { background: "var(--border-strong)" } },
  ].filter((p) => p.n > 0) as { key: string; n: number; style: CSSProperties }[];
  const total = parts.reduce((s, p) => s + p.n, 0);
  return (
    <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-surface-sunken" aria-hidden>
      {parts.map((p, i) => (
        <span
          key={p.key}
          className="fx-grow-x h-full first:rounded-l-full last:rounded-r-full"
          style={{ ...p.style, flexGrow: p.n, flexBasis: 0, ["--d" as string]: 300 + i * 90 } as CSSProperties}
        />
      ))}
      {total === 0 && <span className="h-full w-full" />}
    </div>
  );
}

export function AgentCard({ agent, load, now, next, index }: { agent: AgentProfile; load: AgentLoad; now?: AgentTask; next?: AgentTask; index: number }) {
  const areas = areasFor(agent.key);
  return (
    <article
      className="fx-rise ag-lift group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-surface p-5 shadow-[0_1px_2px_rgba(33,24,16,0.04)]"
      style={{ "--d": 120 + index * 80 } as CSSProperties}
    >
      {/* Coloured wash in the corner, in the agent's own colour. */}
      <span
        aria-hidden
        className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full opacity-60 blur-2xl transition-opacity duration-500 group-hover:opacity-100"
        style={{ background: agent.soft }}
      />
      <div className="relative flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl" style={{ background: agent.soft, color: agent.color }}>
          <AgentGlyph agent={agent.key} className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-serif text-2xl font-extrabold uppercase leading-none tracking-wide">{agent.name}</p>
          <p className="eyebrow mt-1" style={{ color: agent.color }}>
            {agent.role}
          </p>
        </div>
        <Status load={load} />
      </div>

      <div className="relative mt-4 min-h-[3.25rem] rounded-xl bg-background/70 px-3 py-2.5">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-soft">{now ? "On it now" : next ? "Up next" : "Nothing queued"}</p>
        <p className="mt-0.5 line-clamp-2 text-sm leading-snug">{now?.task ?? next?.task ?? "Free to take a new task."}</p>
      </div>

      <div className="relative mt-4 space-y-1.5">
        <LoadBar load={load} color={agent.color} />
        <p className="flex flex-wrap gap-x-3 text-xs text-muted">
          <span>
            <b className="font-semibold text-foreground">{load.running}</b> running
          </span>
          <span>
            <b className="font-semibold text-foreground">{load.open}</b> queued
          </span>
          {load.needsYou > 0 && (
            <span className="text-warning">
              <b className="font-semibold">{load.needsYou}</b> need you
            </span>
          )}
          <span>
            <b className="font-semibold text-foreground">{load.done}</b> done
          </span>
        </p>
      </div>

      <div className="relative mt-4">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-soft">Looks after</p>
        <ul className="mt-1.5 flex flex-wrap gap-1.5" title={agent.lane.join(", ")}>
          {areas.map((a) => (
            <li key={a.href}>
              <Link
                href={a.href}
                title={`${a.does}${a.live ? "" : " (proposed)"}`}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition hover:text-foreground",
                  a.live ? "border-transparent text-foreground" : "border-dashed border-border-strong text-muted"
                )}
                style={a.live ? { background: agent.soft } : undefined}
              >
                {a.live && <span className="size-1.5 rounded-full" style={{ background: agent.color }} />}
                {a.area}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <p className="relative mt-auto flex items-center gap-1.5 pt-4 text-xs text-muted-soft">
        <svg viewBox="0 0 16 16" className="size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <circle cx="8" cy="8" r="6.25" />
          <path d="M8 4.5V8l2.5 1.5" strokeLinecap="round" />
        </svg>
        {agent.checks}
      </p>
    </article>
  );
}
