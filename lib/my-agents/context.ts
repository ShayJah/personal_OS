/**
 * Project context packs: one short row per project in the bridge sheet's "Context" tab.
 * A Queue row then says "Context: <project>", and an agent reads that one row instead of
 * being handed the whole history. Fewer tokens per task, and parts can run in parallel
 * because every agent starts from the same brief.
 */
export const CONTEXT_TAB = "Context";
export const CONTEXT_HEADERS = ["Project", "Brief", "Due", "Status", "Next step", "Open tasks", "Updated"] as const;

export interface ProjectContextInput {
  name: string;
  description: string | null;
  dueLabel: string | null;
  statusLabel: string;
  next: string | null;
  openTasks: number;
}

const MAX_BRIEF = 280;

const oneLine = (s: string | null | undefined, max = 200) => {
  const t = (s ?? "").replace(/\s+/g, " ").trim();
  const safe = /^[=+\-@]/.test(t) ? `'${t}` : t;
  return safe.length > max ? `${safe.slice(0, max - 1)}…` : safe;
};

export function buildContextRows(projects: ProjectContextInput[], updated: string): string[][] {
  return [
    [...CONTEXT_HEADERS],
    ...projects.map((p) => [
      oneLine(p.name, 80),
      oneLine(p.description, MAX_BRIEF),
      p.dueLabel ?? "",
      p.statusLabel,
      oneLine(p.next, 160),
      String(p.openTasks),
      updated,
    ]),
  ];
}

/** The note that goes at the start of a Queue row's Inputs. */
export const contextRef = (projectName: string) => `Context: ${oneLine(projectName, 80)} (Context tab)`;
