"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { syncProjectContext, type ContextState } from "./actions";

/** Writes one short brief per project to the sheet's Context tab, so agents read a row instead of a history. */
export function ContextSyncButton({ disabled }: { disabled: boolean }) {
  const [state, action, pending] = useActionState<ContextState>(syncProjectContext, { status: "idle" });
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <Button type="submit" variant="outline" size="sm" disabled={pending || disabled}>
        {pending ? "Updating…" : "Update project notes"}
      </Button>
      {state.status === "ok" && <span className="text-xs text-success">{state.count} project notes updated. Agents read them from now on.</span>}
      {state.status === "error" && <span className="text-xs text-danger">{state.message}</span>}
    </form>
  );
}
