"use client";

import { useActionState, useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AGENT_ROSTER, agentByKey } from "@/lib/my-agents/roster";
import { routeTask, splitTasks } from "@/lib/my-agents/router";
import { handOffTasks, type HandOffState } from "./actions";

const field = "w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-base sm:text-sm";

export function HandOffForm({ projects, disabledReason }: { projects: { id: string; name: string }[]; disabledReason: string | null }) {
  const [state, action, pending] = useActionState<HandOffState, FormData>(handOffTasks, { status: "idle" });
  const [text, setText] = useState("");
  const [to, setTo] = useState("auto");

  // Live preview of who gets each line. Same router the server uses, so what you see is what is written.
  const preview = useMemo(
    () => splitTasks(text).slice(0, 10).map((line) => ({ line, route: routeTask(line) })),
    [text]
  );

  return (
    <Card>
      <p className="eyebrow">Hand off work</p>
      <p className="mt-1 text-sm text-muted">
        One task per line. Each line becomes its own row, so independent parts run at the same time. Pick a project and
        every row points the agent to that project&apos;s short brief instead of the whole history.
      </p>
      <form action={action} className="mt-4 space-y-3">
        <textarea
          name="tasks"
          required
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={"Research 5 Instagram accounts in our niche\nBuild the pricing section on the site\nSummarize last week's client notes"}
          className={field}
        />
        {preview.length > 0 && (
          <ul className="space-y-1 text-sm">
            {preview.map(({ line, route }, i) => {
              const key = to === "auto" ? route.key : (to as typeof route.key);
              const agent = agentByKey(key);
              return (
                <li key={`${i}-${line}`} className="flex items-start gap-2">
                  <span className={`mt-1.5 size-2 shrink-0 rounded-full ${agent.dot}`} aria-hidden />
                  <span>
                    <span className="font-medium">{agent.name}</span> · {line}
                    {to === "auto" && <span className="block text-xs text-muted">{route.reason}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-xs text-muted">
            Send to
            <select name="to" value={to} onChange={(e) => setTo(e.target.value)} className={field}>
              <option value="auto">Best fit (automatic)</option>
              {AGENT_ROSTER.map((a) => (
                <option key={a.key} value={a.key}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-muted">
            Priority
            <select name="priority" defaultValue="P2" className={field}>
              <option value="P1">P1, urgent</option>
              <option value="P2">P2, normal</option>
              <option value="P3">P3, whenever</option>
            </select>
          </label>
          <label className="text-xs text-muted">
            Project brief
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
        <div className="grid gap-3 sm:grid-cols-2">
          <input name="inputs" maxLength={500} placeholder="Links or extra context (optional)" className={field} />
          <input name="doneWhen" maxLength={300} placeholder="Done when… (optional)" className={field} />
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <input name="due" maxLength={40} placeholder="Due, e.g. 2026-12-15 17:00" className={`${field} sm:w-60`} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="needsYes" /> Needs my yes before it goes out
          </label>
        </div>
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={pending || Boolean(disabledReason)}>
            {pending ? "Adding…" : "Add to the queue"}
          </Button>
          {disabledReason && <span className="text-sm text-muted">{disabledReason}</span>}
        </div>
        {state.status === "error" && <p className="text-sm text-danger">{state.message}</p>}
        {state.status === "ok" && (
          <p className="text-sm text-success">
            Added {state.created.map((c) => `${c.id} for ${c.agent}`).join(", ")}.
          </p>
        )}
      </form>
    </Card>
  );
}
