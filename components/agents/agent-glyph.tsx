import type { AgentKey } from "@/lib/my-agents/roster";

/**
 * One simple mark per agent, drawn on a 24-unit grid in the current text colour.
 * Claude: a spark (builds). Instinct: a compass (leads and steers). Muse: a lens (content). Gemini: twin diamonds (delegated pairs).
 */
export function AgentGlyphPaths({ agent }: { agent: AgentKey | null }) {
  switch (agent) {
    case "claude":
      return (
        <g strokeLinecap="round">
          <path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4" />
          <circle cx="12" cy="12" r="2.4" fill="currentColor" stroke="none" />
        </g>
      );
    case "instinct":
      return (
        <g strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 5.5 14.4 12 12 18.5 9.6 12Z" />
          <path d="M12 5.5 14.4 12H9.6Z" fill="currentColor" />
        </g>
      );
    case "muse":
      return (
        <g strokeLinecap="round">
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="3.6" />
          <path d="M12 3v5.4M19.8 7.5l-4.7 2.7M19.8 16.5l-4.7-2.7M12 21v-5.4M4.2 16.5l4.7-2.7M4.2 7.5l4.7 2.7" />
        </g>
      );
    case "gemini":
      return (
        <g strokeLinejoin="round">
          <path d="M8.5 4 14 12l-5.5 8L3 12Z" />
          <path d="M15.5 4 21 12l-5.5 8L10 12Z" />
        </g>
      );
    default:
      return <circle cx="12" cy="12" r="4" fill="currentColor" stroke="none" />;
  }
}

export function AgentGlyph({ agent, className, strokeWidth = 1.6 }: { agent: AgentKey | null; className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} aria-hidden="true" className={className}>
      <AgentGlyphPaths agent={agent} />
    </svg>
  );
}
