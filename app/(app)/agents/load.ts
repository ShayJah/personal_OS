import { requireSession } from "@/lib/auth/dal";
import { recentAgentRuns } from "@/lib/home";
import { listProjectsWithProgress } from "@/lib/projects";
import { computeProjectHealth, type ProjectStatus } from "@/lib/project-health";
import { linkProjects, type AgentTask, type ProjectRef } from "@/lib/my-agents/board";
import { backgroundJobs, type BackgroundJob } from "@/lib/my-agents/background";
import { demoTasks } from "@/lib/my-agents/demo";
import { agentsSheetUrl, loadQueue } from "@/lib/my-agents/sheet";

export interface AgentsData {
  tasks: AgentTask[];
  projects: ProjectRef[];
  slipping: { id: string; name: string; status: ProjectStatus }[];
  runs: { id: string; agent: string; status: string }[];
  jobs: BackgroundJob[];
  sheetLink: string | null;
  /** Why rows can't be added, or null when the hand-off form works. */
  disabledReason: string | null;
  /** Set when the page shows made-up rows instead of the sheet. */
  demo: { reason: string } | null;
}

/** Everything the agents pages show. Shared by the board and the behind-the-scenes page. */
export async function loadAgentsData(demoParam: string | undefined): Promise<AgentsData> {
  const session = await requireSession();
  const userId = session.user.id;

  const [queue, projects, runs] = await Promise.all([loadQueue(userId), listProjectsWithProgress(userId), recentAgentRuns(userId, 8)]);

  // Made-up rows when asked for (?demo=1) or when the sheet can't be read, so the page never looks broken.
  // The hand-off form stays tied to the real sheet, so demo rows are never written anywhere.
  const demo = demoParam === "1" ? { reason: "Remove ?demo=1 from the address to see the real board." } : !queue.ok ? { reason: queue.message } : null;
  const tasks: AgentTask[] = demo ? demoTasks() : queue.ok ? queue.tasks : [];

  const projectRefs: ProjectRef[] = projects.map((p) => ({ id: p.id, name: p.name }));

  // "Up for grabs": projects that are slipping and have no agent row in flight.
  const busy = new Set(tasks.filter((t) => t.lane === "open" || t.lane === "running").flatMap((t) => linkProjects(t, projectRefs).map((p) => p.id)));
  const now = new Date();
  const slipping = projects
    .map((p) => ({ p, health: computeProjectHealth({ total: p.taskCount, completed: p.completedCount, createdAt: p.createdAt, dueDate: p.dueDate, now }) }))
    .filter(({ p, health }) => !busy.has(p.id) && (health.status === "behind" || health.status === "at_risk" || health.status === "not_started"))
    .slice(0, 6)
    .map(({ p, health }) => ({ id: p.id, name: p.name, status: health.status }));

  const disabledReason = !queue.ok ? queue.message : queue.canWrite ? null : "Sign out and back in with Google to let the app add rows.";

  return { tasks, projects: projectRefs, slipping, runs, jobs: backgroundJobs(), sheetLink: agentsSheetUrl(), disabledReason, demo };
}
