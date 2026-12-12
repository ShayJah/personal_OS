"use client";

import { useActionState, useEffect, useId, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { AgentLogo } from "@/components/agents/agent-glyph";
import { AGENT_ROSTER, agentByKey, type AgentKey } from "@/lib/my-agents/roster";
import { routeTask, splitTasks } from "@/lib/my-agents/router";
import { cn } from "@/lib/utils";
import { handOffTasks, type HandOffState } from "./actions";

const field = "w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-base sm:text-sm";

const STEPS = ["Write one task per line", "Each line goes to the best agent", "It lands in Queued, under Work"];

type Projects = { id: string; name: string }[];

/**
 * One clean button. Pressing it opens a panel right under it, in the page, that says what will happen,
 * shows who gets each line as you type, and keeps the extra fields folded away until you want them.
 */
export function HandOffButton({ projects, disabledReason, hint }: { projects: Projects; disabledReason: string | null; hint?: string }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={panelId}
          className="press group inline-flex min-h-11 items-center gap-2 rounded-full bg-foreground py-1 pl-1.5 pr-5 text-sm font-semibold text-background transition-colors hover:bg-foreground/85"
        >
          <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-background text-foreground">
            <svg
              viewBox="0 0 16 16"
              className={cn("size-3.5 transition-transform duration-300", open && "rotate-45")}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M8 3v10M3 8h10" />
            </svg>
          </span>
          {open ? "Close" : "Hand off a task"}
        </button>
        {hint && !open && <p className="text-sm text-muted">{hint}</p>}
      </div>

      <div id={panelId}>{open && <HandOffPanel projects={projects} disabledReason={disabledReason} onClose={() => setOpen(false)} />}</div>
    </div>
  );
}

/** Mounted only while open, so each opening starts with an empty form. */
function HandOffPanel({ projects, disabledReason, onClose }: { projects: Projects; disabledReason: string | null; onClose: () => void }) {
  const [state, action, pending] = useActionState<HandOffState, FormData>(handOffTasks, { status: "idle" });
  const [text, setText] = useState("");
  const [to, setTo] = useState<"auto" | AgentKey>("auto");

  // Live preview of who gets each line. Same router the server uses, so what you see is what is written.
  const preview = useMemo(() => splitTasks(text).slice(0, 10).map((line) => ({ line, route: routeTask(line) })), [text]);

  return (
    <div className="panel-in mt-3 rounded-3xl border border-border bg-surface p-4 sm:p-5">
      <div role="region" aria-label="Hand off a task">
        <ol className="grid grid-cols-3 gap-2">
          {STEPS.map((s, i) => (
            <li key={s} className="rounded-xl bg-surface-sunken/70 px-2.5 py-2 text-xs leading-snug text-muted">
              <span className="mb-1 grid size-5 place-items-center rounded-full bg-accent-soft text-[10px] font-bold text-accent">{i + 1}</span>
              {s}
            </li>
          ))}
        </ol>

        {state.status === "ok" ? (
          <div className="mt-5 space-y-4">
            <p className="rounded-xl bg-success-soft px-3 py-3 text-sm text-success">
              {state.created.length === 1 ? "Added one task" : `Added ${state.created.length} tasks`} for {[...new Set(state.created.map((c) => c.agent))].join(", ")}. They show under Queued in Work.
            </p>
            <Button type="button" onClick={onClose} className="w-full">
              Done
            </Button>
          </div>
        ) : (
          <form action={action} className="mt-5 space-y-4">
            <textarea
              name="tasks"
              required
              rows={4}
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={"Research 5 Instagram accounts in our niche\nBuild the pricing section on the site"}
              className={field}
              aria-label="Tasks, one per line"
            />

            {preview.length > 0 && (
              <ul className="space-y-1.5" aria-live="polite">
                {preview.map(({ line, route }, i) => {
                  const key = to === "auto" ? route.key : to;
                  return (
                    <li key={`${i}-${line}`} className="flex items-center gap-2.5 rounded-lg bg-surface-sunken/60 px-2.5 py-2 text-sm">
                      <AgentLogo agent={key} className="size-6 shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{line}</span>
                        <span className="block text-xs text-muted">
                          {agentByKey(key).name}
                          {to === "auto" ? `, ${route.reason}` : ""}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}

            <fieldset>
              <legend className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-soft">Send to</legend>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[{ key: "auto" as const, name: "Best fit" }, ...AGENT_ROSTER].map((a) => (
                  <label
                    key={a.key}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1.5 rounded-full border py-1 pl-1 pr-3 text-xs transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent",
                      to === a.key ? "border-caramel bg-accent-soft text-foreground" : "border-border-strong hover:bg-foreground/5"
                    )}
                  >
                    <input type="radio" name="to" value={a.key} checked={to === a.key} onChange={() => setTo(a.key)} className="sr-only" />
                    {a.key === "auto" ? (
                      <span className="grid size-5 place-items-center rounded-full bg-surface-sunken text-[10px] text-foreground" aria-hidden>
                        ✦
                      </span>
                    ) : (
                      <AgentLogo agent={a.key} shape="circle" className="size-5" />
                    )}
                    {a.name}
                  </label>
                ))}
              </div>
            </fieldset>

            <details className="rounded-xl border border-border px-3 py-2">
              <summary className="cursor-pointer text-sm font-medium">
                More options <span className="text-xs font-normal text-muted">priority, project, due date</span>
              </summary>
              <div className="mt-3 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-xs text-muted">
                    Priority
                    <select name="priority" defaultValue="P2" className={field}>
                      <option value="P1">P1, urgent</option>
                      <option value="P2">P2, normal</option>
                      <option value="P3">P3, whenever</option>
                    </select>
                  </label>
                  <label className="text-xs text-muted">
                    Project
                    <select name="projectId" defaultValue="" className={field}>
                      <option value="">None</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <input name="inputs" maxLength={500} placeholder="Links or extra context" className={field} />
                <input name="doneWhen" maxLength={300} placeholder="Done when…" className={field} />
                <input name="due" maxLength={40} placeholder="Due, e.g. 2026-12-15 17:00" className={field} />
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="needsYes" /> Ask me before anything goes out
                </label>
              </div>
            </details>

            <div className="space-y-2">
              <Button type="submit" disabled={pending || Boolean(disabledReason) || preview.length === 0} className="w-full">
                {pending ? "Adding…" : preview.length > 1 ? `Add ${preview.length} tasks to the queue` : "Add to the queue"}
              </Button>
              {disabledReason && <p className="text-center text-xs text-muted">{disabledReason}</p>}
              {state.status === "error" && <p className="text-center text-sm text-danger">{state.message}</p>}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
