/**
 * The assistants that work for Sheja and share the bridge sheet. Edit this list when an agent's job changes.
 * Kept free of private details on purpose: this repo is public.
 */
export type AgentKey = "claude" | "instinct" | "muse" | "gemini";

export interface AgentProfile {
  key: AgentKey;
  name: string;
  role: string;
  /** What this agent owns. Work outside its lane goes to another agent as a new Queue row. */
  lane: string[];
  /** When it reads the bridge sheet. */
  checks: string;
  /** Where Sheja talks to it. */
  home: string;
  /** Tailwind classes for the agent's dot. */
  dot: string;
  /** The same colour as a CSS value, for SVG graphics and accents. */
  color: string;
  /** Soft tint of that colour, for chips and avatar backgrounds. */
  soft: string;
  /** A lighter version that reads on the dark "night" panels. */
  bright: string;
}

export const AGENT_ROSTER: AgentProfile[] = [
  {
    key: "claude",
    name: "Claude",
    role: "Builder",
    lane: ["Code and app features", "Docs, plans and research write-ups", "Design and video animations", "Marketing plans and outreach drafts"],
    checks: "About 9:45 AM, 1:45 PM and 8:45 PM, and whenever you ask",
    home: "Claude Duet",
    dot: "bg-accent",
    color: "var(--accent)",
    soft: "var(--accent-soft)",
    bright: "var(--accent-bright)",
  },
  {
    key: "instinct",
    name: "Instinct",
    role: "Operations",
    lane: ["Follow-ups and inbox watch", "Calendar and week planning", "Monitoring and reminders", "Client ops and invoicing"],
    checks: "Morning, midday and evening routine checks",
    home: "Instinct AI",
    dot: "bg-success",
    color: "var(--success)",
    soft: "var(--success-soft)",
    bright: "var(--success-bright)",
  },
  {
    key: "muse",
    name: "Muse",
    role: "Content",
    lane: ["Instagram research", "Content ideas and posts", "Trends and competitor accounts"],
    checks: "Reads the bridge sheet when it runs",
    home: "Muse",
    dot: "bg-violet",
    color: "var(--violet)",
    soft: "var(--violet-soft)",
    bright: "var(--violet-bright)",
  },
  {
    key: "gemini",
    name: "Gemini",
    role: "Delegated work",
    lane: ["Cheaper bulk tasks handed off by the others", "Summaries, rewrites and first drafts"],
    checks: "When another agent or you hand it a task",
    home: "Gemini",
    dot: "bg-info",
    color: "var(--info)",
    soft: "var(--info-soft)",
    bright: "var(--info-bright)",
  },
];

/** "Claude", "claude ", "Claude Duet" -> "claude". Unknown names (e.g. "Sheja") return null. */
export function agentKeyFor(name: string | null | undefined): AgentKey | null {
  const n = (name ?? "").trim().toLowerCase();
  if (!n) return null;
  return AGENT_ROSTER.find((a) => n === a.key || n.startsWith(`${a.key} `))?.key ?? null;
}

export const agentByKey = (key: AgentKey) => AGENT_ROSTER.find((a) => a.key === key)!;
