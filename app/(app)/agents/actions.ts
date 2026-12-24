"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/lib/auth/dal";
import { getUserPreferences } from "@/lib/user/preferences";
import { listProjectsWithProgress } from "@/lib/projects";
import { computeProjectHealth, formatDay, pickNextTask, STATUS_META } from "@/lib/project-health";
import { buildQueueRow, nextTaskId, sheetTimestamp } from "@/lib/my-agents/board";
import { buildContextRows } from "@/lib/my-agents/context";
import { AGENT_ROSTER, agentByKey, type AgentKey } from "@/lib/my-agents/roster";
import { routeTask, splitTasks } from "@/lib/my-agents/router";
import { appendQueueRows, loadQueue, writeContextTab } from "@/lib/my-agents/sheet";

export type HandOffState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "ok"; created: { id: string; agent: string; task: string }[] };

const AGENT_KEYS = AGENT_ROSTER.map((a) => a.key) as [AgentKey, ...AgentKey[]];

const handOffSchema = z.object({
  tasks: z.string().trim().min(1, "Write at least one task.").max(4000),
  to: z.union([z.literal("auto"), z.enum(AGENT_KEYS)]),
  priority: z.enum(["P1", "P2", "P3"]),
  projectId: z.string().max(100).optional(),
  inputs: z.string().max(500).optional(),
  doneWhen: z.string().max(300).optional(),
  due: z.string().max(40).optional(),
  needsYes: z.boolean(),
});

const MAX_ROWS = 10;

/**
 * Adds one Queue row per line, each sent to the best-suited agent unless one was picked.
 * Rows only request work; nothing here sends, posts or spends anything.
 */
export async function handOffTasks(_prev: HandOffState, formData: FormData): Promise<HandOffState> {
  const session = await requireSession();
  const userId = session.user.id;
  const parsed = handOffSchema.safeParse({
    tasks: String(formData.get("tasks") ?? ""),
    to: String(formData.get("to") ?? "auto"),
    priority: String(formData.get("priority") ?? "P2"),
    projectId: String(formData.get("projectId") ?? "") || undefined,
    inputs: String(formData.get("inputs") ?? "") || undefined,
    doneWhen: String(formData.get("doneWhen") ?? "") || undefined,
    due: String(formData.get("due") ?? "") || undefined,
    needsYes: formData.get("needsYes") === "on",
  });
  if (!parsed.success) return { status: "error", message: parsed.error.issues[0]?.message ?? "Check the form." };
  const input = parsed.data;

  const lines = splitTasks(input.tasks).map((l) => l.slice(0, 200));
  if (lines.length === 0) return { status: "error", message: "Write at least one task." };
  if (lines.length > MAX_ROWS) return { status: "error", message: `Hand off up to ${MAX_ROWS} tasks at a time.` };

  // Re-read the queue right before writing so new IDs follow whatever the agents added since the page loaded.
  const queue = await loadQueue(userId);
  if (!queue.ok) return { status: "error", message: queue.message };
  if (!queue.canWrite) return { status: "error", message: "Sign out and back in with Google to let the app add rows to the sheet." };

  let project: string | undefined;
  if (input.projectId) {
    const projects = await listProjectsWithProgress(userId);
    project = projects.find((p) => p.id === input.projectId)?.name;
  }

  const { timezone } = await getUserPreferences(userId);
  const created = sheetTimestamp(new Date(), timezone);
  const known = queue.tasks.map((t) => ({ id: t.id }));
  const rows: string[][] = [];
  const summary: { id: string; agent: string; task: string }[] = [];

  for (const task of lines) {
    const key = input.to === "auto" ? routeTask(task, input.inputs).key : input.to;
    const agent = agentByKey(key).name;
    const id = nextTaskId(known);
    known.push({ id });
    rows.push(buildQueueRow({ ...input, task, to: agent, project }, id, created));
    summary.push({ id, agent, task });
  }

  try {
    await appendQueueRows(userId, rows);
  } catch (err) {
    console.error("Agents hand-off failed:", err);
    return { status: "error", message: "Couldn't add the rows to the sheet. Nothing was added." };
  }
  revalidatePath("/agents");
  return { status: "ok", created: summary };
}

export type ContextState = { status: "idle" } | { status: "error"; message: string } | { status: "ok"; count: number };

/** Rewrites the sheet's Context tab from this app's projects: one short brief per project. */
export async function syncProjectContext(): Promise<ContextState> {
  const session = await requireSession();
  const userId = session.user.id;
  const [projects, { timezone }] = await Promise.all([listProjectsWithProgress(userId), getUserPreferences(userId)]);
  const now = new Date();
  const rows = buildContextRows(
    projects.map((p) => {
      const { status } = computeProjectHealth({ total: p.taskCount, completed: p.completedCount, createdAt: p.createdAt, dueDate: p.dueDate, now });
      return {
        name: p.name,
        description: p.description,
        dueLabel: p.dueDate ? formatDay(p.dueDate) : null,
        statusLabel: STATUS_META[status].label,
        next: pickNextTask(p.tasks)?.title ?? null,
        openTasks: p.taskCount - p.completedCount,
      };
    }),
    sheetTimestamp(now, timezone)
  );
  try {
    await writeContextTab(userId, rows);
  } catch (err) {
    console.error("Context tab sync failed:", err);
    return { status: "error", message: "Couldn't write the Context tab. Check that you can edit the sheet." };
  }
  revalidatePath("/agents");
  return { status: "ok", count: rows.length - 1 };
}
