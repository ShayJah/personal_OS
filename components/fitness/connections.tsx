import Link from "next/link";
import { cn } from "@/lib/utils";

type Row = { name: string; feeds: string; state: "on" | "off" | "soon"; detail: string };

/** How the pieces connect, with real status. Each row answers: where does this data come from, and is it flowing? */
export function Connections({ rows }: { rows: Row[] }) {
  return (
    <ul className="divide-y divide-border">
      {rows.map((r) => (
        <li key={r.name} className="flex items-center gap-3 py-3">
          <span className={cn("size-2 shrink-0 rounded-full", r.state === "on" ? "bg-success" : r.state === "soon" ? "bg-transparent ring-1 ring-border-strong" : "bg-muted-soft")} />
          <div className="min-w-0 flex-1">
            <p className="text-[15px]">{r.name}</p>
            <p className="text-xs text-muted-soft">{r.feeds}</p>
          </div>
          {r.state === "off" ? (
            <Link href="/settings" className="shrink-0 text-xs text-accent underline underline-offset-2">Connect</Link>
          ) : (
            <span className="shrink-0 text-xs text-muted">{r.detail}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
