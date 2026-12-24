/**
 * Pure helpers that turn the bridge sheet's Queue tab into the My Agents board.
 * No server imports, so tests and client components can use them.
 */
import { agentKeyFor, type AgentKey } from "./roster";
import { contextRef } from "./context";

/** Queue tab headers, in the order the sheet's Guide tab defines (columns A to P). */
export const QUEUE_HEADERS = [
  "ID",
  "Created",
  "From",
  "To",
  "Type",
  "Priority",
  "Task",
  "Inputs",
  "Done when",
  "Due",
  "Status",
  "Picked up",
  "Result",
  "Output link",
  "Updated",
  "Needs Sheja's yes",
] as const;

export const QUEUE_STATUSES = ["New", "Picked up", "Waiting on Sheja", "Blocked", "Done", "Cancelled"] as const;

/** Where a row shows on the board. "idea" = could be worked on, nobody has started it. */
export type BoardLane = "open" | "running" | "needs_you" | "done" | "idea" | "cancelled";

export interface AgentTask {
  id: string;
  created: string;
  from: string;
  fromKey: AgentKey | null;
  to: string;
  toKey: AgentKey | null;
  type: string;
  priority: string;
  task: string;
  inputs: string;
  doneWhen: string;
  due: string;
  status: string;
  pickedUp: string;
  result: string;
  outputLink: string;
  updated: string;
  needsYes: boolean;
  lane: BoardLane;
  /** Parent ID when Inputs starts with "Part of X-123". */
  parentId: string | null;
}

const norm = (s: string) => s.trim().toLowerCase().replace(/[’']/g, "'");

export function laneFor(status: string, type: string): BoardLane {
  const s = norm(status);
  if (s === "picked up" || s === "in progress" || s === "running") return "running";
  if (s === "waiting on sheja" || s === "blocked") return "needs_you";
  if (s === "done") return "done";
  if (s === "cancelled" || s === "canceled") return "cancelled";
  if (s === "idea" || norm(type) === "idea") return "idea";
  return "open";
}

/**
 * Reads rows by header name, not position, so an added or moved column never shifts the data.
 * Blank rows and rows without an ID or task are skipped.
 */
export function parseQueue(rows: string[][]): AgentTask[] {
  if (rows.length < 2) return [];
  const header = rows[0].map(norm);
  const col = (name: string) => header.indexOf(norm(name));
  const idx = Object.fromEntries(QUEUE_HEADERS.map((h) => [h, col(h)])) as Record<(typeof QUEUE_HEADERS)[number], number>;
  const cell = (row: string[], h: (typeof QUEUE_HEADERS)[number]) => (idx[h] >= 0 ? (row[idx[h]] ?? "").trim() : "");

  return rows.slice(1).flatMap((row): AgentTask[] => {
    const id = cell(row, "ID");
    const task = cell(row, "Task");
    if (!id && !task) return [];
    const inputs = cell(row, "Inputs");
    const status = cell(row, "Status") || "New";
    const type = cell(row, "Type");
    return [
      {
        id: id || "(no ID)",
        created: cell(row, "Created"),
        from: cell(row, "From"),
        fromKey: agentKeyFor(cell(row, "From")),
        to: cell(row, "To"),
        toKey: agentKeyFor(cell(row, "To")),
        type,
        priority: cell(row, "Priority").toUpperCase(),
        task,
        inputs,
        doneWhen: cell(row, "Done when"),
        due: cell(row, "Due"),
        status,
        pickedUp: cell(row, "Picked up"),
        result: cell(row, "Result"),
        outputLink: safeLink(cell(row, "Output link")),
        updated: cell(row, "Updated"),
        needsYes: norm(cell(row, "Needs Sheja's yes")) === "yes",
        lane: laneFor(status, type),
        parentId: /^part of\s+([a-z]-\d+)/i.exec(inputs)?.[1]?.toUpperCase() ?? null,
      },
    ];
  });
}

/** Only plain https links are shown as links. Anything else (javascript:, data:, text) is dropped. */
export function safeLink(value: string): string {
  try {
    const u = new URL(value);
    return u.protocol === "https:" ? u.toString() : "";
  } catch {
    return "";
  }
}

const PRIORITY_RANK: Record<string, number> = { P1: 0, P2: 1, P3: 2 };

/** P1 first, then oldest first, the same order the agents use to pick up work. */
export function byPriorityThenAge(a: AgentTask, b: AgentTask) {
  const pa = PRIORITY_RANK[a.priority] ?? 3;
  const pb = PRIORITY_RANK[b.priority] ?? 3;
  return pa - pb || a.created.localeCompare(b.created);
}

export interface Board {
  open: AgentTask[];
  running: AgentTask[];
  needs_you: AgentTask[];
  idea: AgentTask[];
  /** Newest first, capped. */
  done: AgentTask[];
}

export function groupBoard(tasks: AgentTask[], doneLimit = 8): Board {
  const pick = (lane: BoardLane) => tasks.filter((t) => t.lane === lane);
  return {
    open: pick("open").sort(byPriorityThenAge),
    running: pick("running").sort(byPriorityThenAge),
    needs_you: pick("needs_you").sort(byPriorityThenAge),
    idea: pick("idea").sort(byPriorityThenAge),
    done: pick("done")
      .sort((a, b) => (b.updated || b.created).localeCompare(a.updated || a.created))
      .slice(0, doneLimit),
  };
}

export interface AgentLoad {
  open: number;
  running: number;
  needsYou: number;
  done: number;
}

/** Per-agent counts, by who the row is addressed to. */
export function loadByAgent(tasks: AgentTask[]): Record<AgentKey, AgentLoad> {
  const empty = (): AgentLoad => ({ open: 0, running: 0, needsYou: 0, done: 0 });
  const out: Record<AgentKey, AgentLoad> = { claude: empty(), instinct: empty(), muse: empty(), gemini: empty() };
  for (const t of tasks) {
    if (!t.toKey) continue;
    const l = out[t.toKey];
    if (t.lane === "open" || t.lane === "idea") l.open++;
    else if (t.lane === "running") l.running++;
    else if (t.lane === "needs_you") l.needsYou++;
    else if (t.lane === "done") l.done++;
  }
  return out;
}

export interface ProjectRef {
  id: string;
  name: string;
}

/**
 * Links a row to the app's projects whose name appears in its Task or Inputs (whole words, case-insensitive).
 * Names shorter than 3 characters are ignored so "AI" does not match everything.
 */
export function linkProjects(task: Pick<AgentTask, "task" | "inputs">, projects: ProjectRef[]): ProjectRef[] {
  const text = ` ${task.task} ${task.inputs} `.toLowerCase();
  return projects.filter((p) => {
    const name = p.name.trim().toLowerCase();
    if (name.length < 3) return false;
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(text);
  });
}

/** Next free ID for a sender letter: S-001, S-002 ... (S = Sheja, per the Guide tab). */
export function nextTaskId(tasks: Pick<AgentTask, "id">[], letter = "S"): string {
  const re = new RegExp(`^${letter}-(\\d+)$`, "i");
  const max = tasks.reduce((m, t) => {
    const n = re.exec(t.id.trim())?.[1];
    return n ? Math.max(m, Number(n)) : m;
  }, 0);
  return `${letter.toUpperCase()}-${String(max + 1).padStart(3, "0")}`;
}

/** "YYYY-MM-DD HH:MM" in the given time zone, the format the Guide tab asks for. */
export function sheetTimestamp(now: Date, timeZone: string): string {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  } catch {
    parts = new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  }
  const p = (t: string) => parts.find((x) => x.type === t)?.value ?? "00";
  return `${p("year")}-${p("month")}-${p("day")} ${p("hour")}:${p("minute")}`;
}

export interface HandOffInput {
  to: string;
  priority: "P1" | "P2" | "P3";
  task: string;
  inputs?: string;
  doneWhen?: string;
  due?: string;
  needsYes: boolean;
  /** Project whose row in the Context tab the agent should read first. */
  project?: string;
}

/** One-line cells only (Guide rule 2), and nothing a spreadsheet would run as a formula. */
export function cleanCell(value: string | undefined): string {
  const one = (value ?? "").replace(/\s+/g, " ").trim();
  return /^[=+\-@]/.test(one) ? `'${one}` : one;
}

/** A new Queue row (columns A to P) from Sheja. L to O stay empty for whoever picks it up. */
export function buildQueueRow(input: HandOffInput, id: string, created: string): string[] {
  return [
    id,
    created,
    "Sheja",
    cleanCell(input.to),
    "Other",
    input.priority,
    cleanCell(input.task),
    cleanCell([input.project ? contextRef(input.project) : "", input.inputs ?? ""].filter((s) => s.trim()).join(" · ")),
    cleanCell(input.doneWhen),
    cleanCell(input.due),
    "New",
    "",
    "",
    "",
    created,
    input.needsYes ? "Yes" : "No",
  ];
}
