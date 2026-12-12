import type { AgentKey } from "./roster";

/**
 * Which agent looks after each area of the app. Only Instinct's calendar work is set up today;
 * the rest are proposals shown as "proposed" until the agent is told to take that area on.
 */
export interface AreaOwner {
  href: string;
  area: string;
  agent: AgentKey;
  does: string;
  live: boolean;
}

export const AREA_OWNERS: AreaOwner[] = [
  { href: "/calendar", area: "Calendar", agent: "instinct", does: "Plans the week and keeps focus blocks clear", live: true },
  { href: "/tasks", area: "Tasks", agent: "instinct", does: "Nudges you on what's due and overdue", live: false },
  { href: "/outreach", area: "Outreach", agent: "instinct", does: "Watches for replies and lines up follow-ups", live: false },
  { href: "/businesses", area: "Businesses", agent: "instinct", does: "Client ops and invoicing", live: false },
  { href: "/goals", area: "Goals", agent: "instinct", does: "A weekly check on how each goal is pacing", live: false },
  { href: "/projects", area: "Projects", agent: "claude", does: "Builds features and writes plans and docs", live: false },
  { href: "/reports", area: "Reports", agent: "claude", does: "Writes the weekly and monthly reports", live: false },
  { href: "/media", area: "Media", agent: "muse", does: "Content ideas, trends and post drafts", live: false },
  { href: "/fitness", area: "Fitness", agent: "gemini", does: "A weekly summary of sleep and training", live: false },
  { href: "/study", area: "Study", agent: "gemini", does: "Summaries and first drafts of study notes", live: false },
  { href: "/capture", area: "Capture", agent: "gemini", does: "Sorts and summarises what you capture", live: false },
];

export const ownerFor = (href: string) => AREA_OWNERS.find((a) => a.href === href) ?? null;
export const areasFor = (agent: AgentKey) => AREA_OWNERS.filter((a) => a.agent === agent);
