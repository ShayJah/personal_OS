import { requireSession } from "@/lib/auth/dal";
import { recentAgentRuns, spendLast24h, DAILY_USD_CAP } from "@/lib/home";
import { prisma } from "@/lib/db";
import { getUserPreferences } from "@/lib/user/preferences";
import { parseDigest, DIGEST_TYPE, type DigestItem } from "@/lib/agents/home-digest";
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
  /** The day's automatic runs in the user's own time, earliest first. */
  autopilot: { name: string; who: string; time: string; minutes: number }[];
  pendingDrafts: number;
  spend: number;
  spendCap: number;
  shipped: DigestItem[];
  sheetLink: string | null;
  /** Why rows can't be added, or null when the hand-off form works. */
  disabledReason: string | null;
  /** Set when the page shows made-up rows instead of the sheet. */
  demo: { reason: string } | null;
}

/** "12:30" UTC on today's date, shown in the user's zone. Falls back to UTC for a bad zone name. */
function localClock(utcMinutes: number, timezone: string) {
  const d = new Date();
  d.setUTCHours(Math.floor(utcMinutes / 60), utcMinutes % 60, 0, 0);
  const fmt = (timeZone: string) =>
    new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", hourCycle: "h23", timeZone }).formatToParts(d);
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = fmt(timezone);
  } catch {
    parts = fmt("UTC");
  }
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0) % 24;
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  const time = `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
  return { time, minutes: h * 60 + m };
}

/** Everything the agents page shows. */
export async function loadAgentsData(demoParam: string | undefined): Promise<AgentsData> {
  const session = await requireSession();
  const userId = session.user.id;

  const [queue, projects, runs, prefs, spend, pendingDrafts, digest] = await Promise.all([
    loadQueue(userId),
    listProjectsWithProgress(userId),
    recentAgentRuns(userId, 8),
    getUserPreferences(userId),
    spendLast24h(userId),
    prisma.emailDraft.count({ where: { status: "pending", crmRecord: { business: { userId } } } }),
    prisma.report.findFirst({ where: { userId, type: DIGEST_TYPE }, orderBy: { periodStart: "desc" } }),
  ]);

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

  const jobs = backgroundJobs();
  const autopilot = jobs
    .filter((j): j is BackgroundJob & { utcMinutes: number } => j.utcMinutes != null)
    .map((j) => ({ name: j.name, who: j.who, ...localClock(j.utcMinutes, prefs.timezone) }))
    .sort((a, b) => a.minutes - b.minutes);

  return {
    tasks,
    projects: projectRefs,
    slipping,
    runs,
    jobs,
    autopilot,
    pendingDrafts,
    spend,
    spendCap: DAILY_USD_CAP,
    shipped: digest ? parseDigest(digest.content) : [],
    sheetLink: agentsSheetUrl(),
    disabledReason,
    demo,
  };
}
