import Link from "next/link";
import { cn } from "@/lib/utils";
import { agentByKey } from "@/lib/my-agents/roster";
import { ownerFor } from "@/lib/my-agents/areas";
import { AgentGlyph } from "./agent-glyph";

/** "Run by Instinct" chip for the top of an area's page. Proposed owners say so. */
export function AreaOwnerBadge({ href, className, onDark = false }: { href: string; className?: string; onDark?: boolean }) {
  const owner = ownerFor(href);
  if (!owner) return null;
  const agent = agentByKey(owner.agent);
  return (
    <Link
      href="/agents"
      title={owner.does}
      className={cn(
        "inline-flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-xs transition",
        onDark ? "border-white/15 bg-white/5 hover:border-white/30" : "border-border bg-surface hover:border-border-strong",
        className
      )}
    >
      <span
        className="grid size-6 place-items-center rounded-full"
        style={{ background: onDark ? "rgba(255,255,255,0.06)" : agent.soft, color: onDark ? agent.bright : agent.color }}
      >
        <AgentGlyph agent={owner.agent} className="size-3.5" />
      </span>
      <span>
        {owner.live ? "Run by" : "Proposed for"} <span className="font-semibold">{agent.name}</span>
      </span>
    </Link>
  );
}
