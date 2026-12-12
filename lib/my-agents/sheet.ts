import "server-only";
import {
  addTab,
  appendSheetRows,
  fetchSheetRows,
  GoogleSheetsNotConnectedError,
  isSheetsAccessAvailable,
  listTabNames,
  sheetUrl,
  writeSheetRows,
} from "@/lib/google-sheets";
import { parseQueue, type AgentTask } from "./board";
import { CONTEXT_TAB } from "./context";

export const QUEUE_TAB = "Queue";
export const GUIDE_TAB = "Guide";

/**
 * The bridge sheet's ID lives in an env var, never in code: this repo is public.
 * It is read with the signed-in user's own Google token, so the sheet must belong to
 * (or be shared with) the Google account used to sign in.
 */
export function agentsSheetId(): string | null {
  const id = process.env.AGENTS_SHEET_ID?.trim();
  return id && /^[a-zA-Z0-9-_]+$/.test(id) ? id : null;
}

export const agentsSheetUrl = () => {
  const id = agentsSheetId();
  return id ? sheetUrl(id) : null;
};

export type QueueLoad =
  | { ok: true; tasks: AgentTask[]; canWrite: boolean }
  | { ok: false; reason: "not_configured" | "not_connected" | "failed"; message: string };

export async function loadQueue(userId: string): Promise<QueueLoad> {
  const id = agentsSheetId();
  if (!id) return { ok: false, reason: "not_configured", message: "Set AGENTS_SHEET_ID to the bridge sheet's ID." };
  try {
    const [rows, canWrite] = await Promise.all([fetchSheetRows(userId, id, QUEUE_TAB), isSheetsAccessAvailable(userId)]);
    return { ok: true, tasks: parseQueue(rows), canWrite };
  } catch (err) {
    if (err instanceof GoogleSheetsNotConnectedError) return { ok: false, reason: "not_connected", message: err.message };
    console.error("Agents sheet read failed:", err);
    return { ok: false, reason: "failed", message: "Couldn't read the bridge sheet. Check that your Google account can open it." };
  }
}

/** The Guide tab as plain rows, so the guidelines page shows exactly what the agents read. */
export async function loadGuide(userId: string): Promise<string[][] | null> {
  const id = agentsSheetId();
  if (!id) return null;
  try {
    return await fetchSheetRows(userId, id, GUIDE_TAB);
  } catch {
    return null;
  }
}

export async function appendQueueRows(userId: string, rows: string[][]) {
  const id = agentsSheetId();
  if (!id) throw new Error("AGENTS_SHEET_ID is not set.");
  await appendSheetRows(userId, id, QUEUE_TAB, rows);
}

/** Replaces the Context tab (adding it first if it doesn't exist). Only this tab is rewritten. */
export async function writeContextTab(userId: string, rows: string[][]) {
  const id = agentsSheetId();
  if (!id) throw new Error("AGENTS_SHEET_ID is not set.");
  const tabs = await listTabNames(userId, id);
  if (!tabs.includes(CONTEXT_TAB)) await addTab(userId, id, CONTEXT_TAB);
  await writeSheetRows(userId, id, CONTEXT_TAB, rows);
}
