import type { CSSProperties } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { AgentGlyph } from "@/components/agents/agent-glyph";
import { AGENT_ROSTER } from "@/lib/my-agents/roster";
import { loadByAgent, byPriorityThenAge, type AgentTask } from "@/lib/my-agents/board";

export interface AgentsSnapshotProps {
  tasks: AgentTask[];
  /** Set when the tiles show made-up rows, with the reason. */
  demo: string | null;
  pendingDrafts: number;
  spend: number;
  spendCap: number;
  shipped: { title: string; line: string }[];
  runs: { id: string; agent: string; status: string }[];
}

/** The AI team on Today: who is busy, what needs your yes, what shipped and what it cost. */
export function AgentsSnapshot({ tasks, demo, pendingDrafts, spend, spendCap, shipped, runs }: AgentsSnapshotProps) {
  const load = loadByAgent(tasks);
  const needsYou = tasks.filter((t) => t.lane === "needs_you").sort(byPriorityThenAge);
  const spendShare = spendCap > 0 ? Math.min(1, spend / spendCap) : 0;

  return (
    <div className="relative isolate overflow-hidden rounded-[2rem] bg-night p-5 text-[color:var(--oat-on-night)] ag-hero sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow !text-[color:var(--oat-on-night)]/55">Your AI team{demo && " · demo data"}</p>
          <h2 className="mt-1 font-serif text-3xl font-extrabold uppercase tracking-wide sm:text-4xl">
            {needsYou.length > 0 ? `${needsYou.length} waiting on you` : "All moving"}
          </h2>
        </div>
        <Link
          href="/agents"
          className="rounded-full border border-white/15 px-4 py-2 text-sm transition hover:border-caramel/60 hover:bg-white/5"
        >
          Open My agents →
        </Link>
      </div>

      <ul className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {AGENT_ROSTER.map((agent, i) => {
          const l = load[agent.key];
          const now = tasks.find((t) => t.toKey === agent.key && t.lane === "running");
          const state = l.needsYou > 0 ? "Needs you" : l.running > 0 ? "Working" : "Idle";
          return (
            <li
              key={agent.key}
              className="fx-rise ag-lift relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] p-4"
              style={{ "--d": 120 + i * 90 } as CSSProperties}
            >
              <span
                aria-hidden="true"
                className="absolute -right-6 -top-6 size-20 rounded-full opacity-25 blur-2xl"
                style={{ background: agent.bright }}
              />
              <div className="flex items-center gap-3">
                <span
                  className={cn("grid size-10 shrink-0 place-items-center rounded-xl border", l.running > 0 && "ag-halo")}
                  style={{ borderColor: agent.bright, color: agent.bright }}
                >
                  <AgentGlyph agent={agent.key} className="size-5" />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold leading-tight">{agent.name}</span>
                  <span className="block text-xs text-[color:var(--oat-on-night)]/55">{agent.role}</span>
                </span>
              </div>
              <p
                className={cn(
                  "mt-3 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium",
                  state === "Needs you" ? "bg-caramel text-night" : state === "Working" ? "bg-white/10" : "bg-white/5 text-[color:var(--oat-on-night)]/55"
                )}
              >
                {state === "Working" && <span className="size-1.5 animate-pulse rounded-full" style={{ background: agent.bright }} />}
                {state}
              </p>
              <p className="mt-2 line-clamp-2 min-h-[2.5rem] text-[13px] leading-snug text-[color:var(--oat-on-night)]/75">
                {now ? now.task : l.open > 0 ? `${l.open} queued` : "Nothing queued"}
              </p>
              <p className="mt-2 font-mono text-[11px] text-[color:var(--oat-on-night)]/45">
                {l.running} on · {l.open} next · {l.done} done
              </p>
            </li>
          );
        })}
      </ul>

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-xs text-[color:var(--oat-on-night)]/55">Waiting on your yes</p>
          {needsYou.length === 0 && pendingDrafts === 0 ? (
            <p className="mt-2 text-sm text-[color:var(--oat-on-night)]/75">Nothing to approve.</p>
          ) : (
            <ul className="mt-2 space-y-1.5 text-sm">
              {needsYou.slice(0, 3).map((t) => (
                <li key={t.id} className="flex gap-2">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-caramel" />
                  <span className="line-clamp-1">{t.task}</span>
                </li>
              ))}
              {pendingDrafts > 0 && (
                <li>
                  <Link href="/outreach" className="flex gap-2 underline-offset-2 hover:underline">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-caramel" />
                    {pendingDrafts} outreach {pendingDrafts === 1 ? "draft" : "drafts"} to review
                  </Link>
                </li>
              )}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <p className="text-xs text-[color:var(--oat-on-night)]/55">Shipped this week</p>
          {shipped.length === 0 ? (
            <p className="mt-2 text-sm text-[color:var(--oat-on-night)]/75">The summary lands after tonight&apos;s digest.</p>
          ) : (
            <ul className="mt-2 space-y-1.5 text-sm">
              {shipped.slice(0, 3).map((s) => (
                <li key={s.title} className="line-clamp-1">
                  <span className="font-medium">{s.title}</span>
                  <span className="text-[color:var(--oat-on-night)]/55"> · {s.line}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <div className="flex items-baseline justify-between">
            <p className="text-xs text-[color:var(--oat-on-night)]/55">App AI spend, 24h</p>
            <p className="font-mono text-xs">
              ${spend.toFixed(2)} <span className="text-[color:var(--oat-on-night)]/45">/ ${spendCap.toFixed(2)}</span>
            </p>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className={cn("fx-grow-x h-full rounded-full", spendShare > 0.85 ? "bg-[color:var(--danger)]" : "bg-caramel")}
              style={{ width: `${Math.max(2, spendShare * 100)}%`, "--d": 400 } as CSSProperties}
            />
          </div>
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {runs.length === 0 && <li className="text-xs text-[color:var(--oat-on-night)]/55">No runs in the last day.</li>}
            {runs.slice(0, 4).map((r) => (
              <li key={r.id} className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[11px] text-[color:var(--oat-on-night)]/75">
                {r.agent} · {r.status}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
