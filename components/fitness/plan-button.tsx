"use client";

import { useFormStatus } from "react-dom";

export function PlanButton({ label = "Add to calendar" }: { label?: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="min-h-11 shrink-0 rounded-full border border-border-strong bg-surface px-4 text-xs font-medium text-foreground transition hover:bg-accent-soft disabled:opacity-60 sm:min-h-9"
    >
      {pending ? "Adding…" : label}
    </button>
  );
}
