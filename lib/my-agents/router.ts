/**
 * Picks the best-suited agent for a task from plain keyword matches against each agent's lane.
 * Deliberately not an AI call: routing costs nothing, runs instantly and is easy to read and tune.
 * Add or move keywords here when an agent's job changes.
 */
import { agentByKey, type AgentKey } from "./roster";

const KEYWORDS: Record<AgentKey, string[]> = {
  claude: [
    "build", "code", "coding", "app", "feature", "bug", "fix", "repo", "github", "deploy", "website", "site", "page",
    "landing", "design", "mockup", "figma", "animation", "video", "remotion", "doc", "docs", "plan", "strategy",
    "research", "write-up", "report", "proposal", "pitch", "deck", "outreach", "email draft", "template", "automation",
    "script", "integration", "api", "database",
  ],
  instinct: [
    "follow up", "follow-up", "remind", "reminder", "calendar", "schedule", "meeting", "book", "week plan", "plan my week",
    "inbox", "reply", "invoice", "invoicing", "payment", "client check-in", "check in", "monitor", "watch", "track",
    "deadline", "renewal", "ops", "admin",
  ],
  muse: [
    "instagram", "ig", "reel", "carousel", "post", "caption", "hashtag", "content", "ugc", "tiktok",
    "story", "stories", "trend", "influencer", "creator", "competitor accounts", "engagement", "audience",
    "content calendar", "hook",
  ],
  gemini: [
    "summarize", "summarise", "summary", "rewrite", "reword", "translate", "list", "bulk", "batch", "clean up",
    "cleanup", "format", "extract", "categorize", "categorise", "tag", "first draft", "transcribe", "proofread",
  ],
};

export interface RouteResult {
  key: AgentKey;
  /** Plain-English reason shown next to the pick. */
  reason: string;
  /** The words that matched, best agent first. */
  matched: string[];
  /** True when no keyword matched and Claude got it by default. */
  fallback: boolean;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Whole-word match, plural allowed ("caption" matches "captions"). */
function matchesFor(text: string, key: AgentKey): string[] {
  return KEYWORDS[key].filter((kw) => new RegExp(`(^|[^a-z0-9])${escape(kw)}s?([^a-z0-9]|$)`).test(text));
}

/**
 * Scores each agent by matched keywords (multi-word phrases count double, since they are more specific),
 * plus one point for the keyword the task opens with, since the first verb usually says what kind of work it is.
 * Ties go to the earlier agent in KEYWORDS order except Gemini, which only wins outright, so
 * real work is not pushed to the cheaper model by one generic word like "list".
 */
export function routeTask(task: string, inputs = ""): RouteResult {
  const text = ` ${task} ${inputs} `.toLowerCase();
  const scored = (Object.keys(KEYWORDS) as AgentKey[]).map((key) => {
    const matched = matchesFor(text, key);
    const lead = matched.some((kw) => text.trimStart().startsWith(kw)) ? 1 : 0;
    const score = matched.reduce((s, kw) => s + (kw.includes(" ") ? 2 : 1), 0) + lead;
    return { key, matched, score };
  });
  const best = [...scored].sort((a, b) => b.score - a.score || (a.key === "gemini" ? 1 : b.key === "gemini" ? -1 : 0))[0];

  if (!best || best.score === 0) {
    return { key: "claude", matched: [], fallback: true, reason: "No clear match, so Claude takes it and can pass it on." };
  }
  const agent = agentByKey(best.key);
  const words = best.matched.slice(0, 3).map((w) => `"${w}"`).join(", ");
  return { key: best.key, matched: best.matched, fallback: false, reason: `${agent.name} handles ${agent.role.toLowerCase()} work (matched ${words}).` };
}

/** Splits a pasted list into one task per line, dropping bullets and numbering. */
export function splitTasks(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim())
    .filter(Boolean);
}
