import Link from "next/link";
import { cn } from "@/lib/utils";
import { agentByKey } from "@/lib/my-agents/roster";
import { ownerFor } from "@/lib/my-agents/areas";
import { AgentLogo } from "./agent-glyph";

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
      <AgentLogo agent={owner.agent} shape="circle" className="size-6 shrink-0" />
      <span>
        {owner.live ? "Run by" : "Proposed for"} <span className="font-semibold">{agent.name}</span>
      </span>
    </Link>
  );
}
