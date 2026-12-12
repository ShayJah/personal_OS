import { describe, expect, it } from "vitest";
import {
  buildQueueRow,
  cleanCell,
  groupBoard,
  laneFor,
  linkProjects,
  loadByAgent,
  nextTaskId,
  parseQueue,
  QUEUE_HEADERS,
  safeLink,
  sheetTimestamp,
} from "@/lib/my-agents/board";
import { agentKeyFor } from "@/lib/my-agents/roster";
import { routeTask, splitTasks } from "@/lib/my-agents/router";
import { buildContextRows, contextRef } from "@/lib/my-agents/context";
import { describeCron } from "@/lib/my-agents/background";

const H = [...QUEUE_HEADERS];
const row = (o: Partial<Record<(typeof QUEUE_HEADERS)[number], string>>) => H.map((h) => o[h] ?? "");

describe("parseQueue", () => {
  it("reads rows by header name and skips blank rows", () => {
    const tasks = parseQueue([
      H,
      row({ ID: "C-001", To: "Instinct", Task: "Connection check", Status: "Done", "Needs Sheja's yes": "No" }),
      [],
      row({ ID: "S-002", To: "muse", Task: "Find 5 accounts", Inputs: "Part of S-001 · links", Priority: "p1", "Needs Sheja's yes": "Yes" }),
    ]);
    expect(tasks).toHaveLength(2);
    expect(tasks[0]).toMatchObject({ id: "C-001", toKey: "instinct", lane: "done", needsYes: false });
    expect(tasks[1]).toMatchObject({ toKey: "muse", lane: "open", priority: "P1", needsYes: true, parentId: "S-001" });
  });

  it("survives moved columns", () => {
    const tasks = parseQueue([["Task", "ID", "Status"], ["Write the plan", "C-009", "Picked up"]]);
    expect(tasks[0]).toMatchObject({ id: "C-009", task: "Write the plan", lane: "running" });
  });

  it("drops links that are not plain https", () => {
    expect(safeLink("javascript:alert(1)")).toBe("");
    expect(safeLink("https://docs.example.com/d/1")).toBe("https://docs.example.com/d/1");
  });
});

describe("board lanes", () => {
  it("maps every sheet status", () => {
    expect(laneFor("New", "Other")).toBe("open");
    expect(laneFor("Picked up", "")).toBe("running");
    expect(laneFor("Waiting on Sheja", "")).toBe("needs_you");
    expect(laneFor("Blocked", "")).toBe("needs_you");
    expect(laneFor("Done", "")).toBe("done");
    expect(laneFor("Cancelled", "")).toBe("cancelled");
    expect(laneFor("New", "Idea")).toBe("idea");
  });

  it("orders open work P1 first, then oldest, and counts load per agent", () => {
    const tasks = parseQueue([
      H,
      row({ ID: "S-001", To: "Claude", Task: "b", Priority: "P2", Created: "2026-12-10 09:00" }),
      row({ ID: "S-002", To: "Claude", Task: "a", Priority: "P1", Created: "2026-12-11 09:00" }),
      row({ ID: "S-003", To: "Gemini", Task: "c", Status: "Picked up" }),
    ]);
    const board = groupBoard(tasks);
    expect(board.open.map((t) => t.id)).toEqual(["S-002", "S-001"]);
    const load = loadByAgent(tasks);
    expect(load.claude.open).toBe(2);
    expect(load.gemini.running).toBe(1);
  });
});

describe("hand-off rows", () => {
  it("numbers new rows after the highest existing S- ID", () => {
    expect(nextTaskId([{ id: "C-004" }, { id: "S-009" }, { id: "S-010" }])).toBe("S-011");
    expect(nextTaskId([])).toBe("S-001");
  });

  it("builds a 16-column row with the project brief first and formulas neutralised", () => {
    const r = buildQueueRow({ to: "Muse", priority: "P1", task: "=IMPORTXML(x)", inputs: "see doc", needsYes: true, project: "Capstone" }, "S-001", "2026-12-12 00:30");
    expect(r).toHaveLength(16);
    expect(r[6]).toBe("'=IMPORTXML(x)");
    expect(r[7]).toBe(`${contextRef("Capstone")} · see doc`);
    expect(r[10]).toBe("New");
    expect(r[15]).toBe("Yes");
    expect(cleanCell("two\nlines")).toBe("two lines");
  });

  it("formats times the way the Guide tab asks", () => {
    expect(sheetTimestamp(new Date("2026-12-12T07:26:00Z"), "Asia/Tokyo")).toBe("2026-12-12 16:26");
    expect(sheetTimestamp(new Date("2026-12-12T07:26:00Z"), "Not/AZone")).toBe("2026-12-12 07:26");
  });
});

describe("routing", () => {
  it("sends each task to the agent whose lane fits", () => {
    expect(routeTask("Research 5 Instagram accounts and draft carousel captions").key).toBe("muse");
    expect(routeTask("Fix the bug on the landing page").key).toBe("claude");
    expect(routeTask("Follow up with the client about the invoice").key).toBe("instinct");
    expect(routeTask("Summarize these meeting notes").key).toBe("gemini");
  });

  it("falls back to Claude when nothing matches, and explains why", () => {
    const r = routeTask("Think about next steps");
    expect(r).toMatchObject({ key: "claude", fallback: true });
    expect(r.reason).toMatch(/No clear match/);
  });

  it("splits a pasted list into one task per line", () => {
    expect(splitTasks("- one\n2) two\n\n• three")).toEqual(["one", "two", "three"]);
  });

  it("matches agent names loosely", () => {
    expect(agentKeyFor(" Claude ")).toBe("claude");
    expect(agentKeyFor("Sheja")).toBeNull();
  });
});

describe("project context", () => {
  it("writes one short row per project", () => {
    const rows = buildContextRows([{ name: "Site refresh", description: "A".repeat(400), dueLabel: "Dec 20", statusLabel: "At risk", next: "Hero copy", openTasks: 3 }], "2026-12-12 00:30");
    expect(rows[0][0]).toBe("Project");
    expect(rows[1][1].length).toBeLessThanOrEqual(280);
    expect(rows[1].slice(2)).toEqual(["Dec 20", "At risk", "Hero copy", "3", "2026-12-12 00:30"]);
  });

  it("links tasks to projects by whole-word name", () => {
    const projects = [{ id: "p1", name: "Airus" }, { id: "p2", name: "AI" }, { id: "p3", name: "cobuu" }];
    expect(linkProjects({ task: "Demo for Airus clients", inputs: "" }, projects).map((p) => p.id)).toEqual(["p1"]);
    expect(linkProjects({ task: "cobuus", inputs: "" }, projects)).toEqual([]);
  });
});

describe("background jobs", () => {
  it("describes simple daily crons", () => {
    expect(describeCron("30 12 * * *")).toBe("Daily at 12:30 UTC");
    expect(describeCron("*/5 * * * *")).toBe("*/5 * * * *");
  });
});

describe("demoTasks", () => {
  it("fills every lane of the board with made-up rows", async () => {
    const { demoTasks } = await import("@/lib/my-agents/demo");
    const board = groupBoard(demoTasks(new Date("2026-12-12T12:00:00")));
    expect(board.open.length).toBeGreaterThan(0);
    expect(board.running.length).toBeGreaterThan(0);
    expect(board.needs_you.length).toBeGreaterThan(0);
    expect(board.done.length).toBeGreaterThan(0);
    expect(board.idea.length).toBeGreaterThan(0);
  });
});
