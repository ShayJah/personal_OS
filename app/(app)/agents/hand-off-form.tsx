"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { AgentLogo } from "@/components/agents/agent-glyph";
import { AGENT_ROSTER, agentByKey, type AgentKey } from "@/lib/my-agents/roster";
import { routeTask, splitTasks } from "@/lib/my-agents/router";
import { cn } from "@/lib/utils";
import { handOffTasks, type HandOffState } from "./actions";

const field = "w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-base sm:text-sm";

const STEPS = ["Write one task per line", "Each line goes to the best agent", "It lands in Queued on the board"];

type Projects = { id: string; name: string }[];

/**
 * One clean button. Pressing it opens a sheet that says what will happen, shows who gets each line as you type,
 * and keeps the extra fields folded away until you want them.
 */
export function HandOffButton({ projects, disabledReason, onDark = false }: { projects: Projects; disabledReason: string | null; onDark?: boolean }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className={cn(
          "group inline-flex min-h-11 items-center gap-2 rounded-full py-1 pl-1.5 pr-5 text-sm font-semibold transition active:scale-[0.98]",
          onDark ? "bg-[color:var(--oat-on-night)] text-night hover:bg-white" : "bg-foreground text-background hover:bg-foreground/85"
        )}
      >
        <span
          aria-hidden
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-full transition-transform duration-300 group-hover:rotate-90",
            onDark ? "bg-night text-[color:var(--oat-on-night)]" : "bg-background text-foreground"
          )}
        >
          <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M8 3v10M3 8h10" />
          </svg>
        </span>
        Hand off a task
      </button>

      {open && <HandOffSheet projects={projects} disabledReason={disabledReason} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Mounted only while open, so each opening starts with an empty form. */
function HandOffSheet({ projects, disabledReason, onClose }: { projects: Projects; disabledReason: string | null; onClose: () => void }) {
  const [state, action, pending] = useActionState<HandOffState, FormData>(handOffTasks, { status: "idle" });
  const [text, setText] = useState("");
  const [to, setTo] = useState<"auto" | AgentKey>("auto");

  // Live preview of who gets each line. Same router the server uses, so what you see is what is written.
  const preview = useMemo(() => splitTasks(text).slice(0, 10).map((line) => ({ line, route: routeTask(line) })), [text]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-foreground/35 backdrop-blur-[2px]" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Hand off a task"
        className="fx-rise relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-border bg-surface p-5 shadow-2xl sm:rounded-3xl sm:p-6"
        style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))" }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Your agent team</p>
            <h2 className="mt-1 font-serif text-3xl">Hand off a task</h2>
          </div>
          <button type="button" onClick={onClose} className="grid size-9 place-items-center rounded-full text-muted hover:bg-foreground/5" aria-label="Close">
            <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="m4 4 8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>

        <ol className="mt-4 grid grid-cols-3 gap-2">
          {STEPS.map((s, i) => (
            <li key={s} className="rounded-xl bg-surface-sunken/70 px-2.5 py-2 text-xs leading-snug text-muted">
              <span className="mb-1 grid size-5 place-items-center rounded-full bg-foreground text-[10px] font-bold text-background">{i + 1}</span>
              {s}
            </li>
          ))}
        </ol>

        {state.status === "ok" ? (
          <div className="mt-5 space-y-4">
            <p className="rounded-xl bg-success-soft px-3 py-3 text-sm text-success">
              Added {state.created.map((c) => `${c.id} for ${c.agent}`).join(", ")}. They show under Queued on the board.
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
                      to === a.key ? "border-foreground bg-foreground text-background" : "border-border-strong hover:bg-foreground/5"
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
