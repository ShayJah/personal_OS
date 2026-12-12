import Link from "next/link";
import { requireSession } from "@/lib/auth/dal";
import { recentAgentRuns } from "@/lib/home";
import { listProjectsWithProgress } from "@/lib/projects";
import { computeProjectHealth, STATUS_META } from "@/lib/project-health";
import { groupBoard, linkProjects, loadByAgent, type AgentTask, type ProjectRef } from "@/lib/my-agents/board";
import { AGENT_ROSTER } from "@/lib/my-agents/roster";
import { backgroundJobs } from "@/lib/my-agents/background";
import { agentsSheetUrl, loadQueue } from "@/lib/my-agents/sheet";
import { Card } from "@/components/ui/card";
import { TaskCard } from "./task-card";
import { HandOffForm } from "./hand-off-form";
import { ContextSyncButton } from "./context-sync-button";

function Column({ title, hint, tasks, projectsFor }: { title: string; hint: string; tasks: AgentTask[]; projectsFor: (t: AgentTask) => ProjectRef[] }) {
  return (
    <section className="space-y-2">
      <div className="flex items-baseline justify-between">
        <p className="eyebrow">{title}</p>
        <span className="text-xs text-muted">{tasks.length}</span>
      </div>
      {tasks.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border-strong p-3 text-sm text-muted">{hint}</p>
      ) : (
        <ul className="space-y-2">
          {tasks.map((t) => (
            <TaskCard key={`${t.id}-${t.created}`} task={t} projects={projectsFor(t)} />
          ))}
        </ul>
      )}
    </section>
  );
}

export default async function AgentsPage() {
  const session = await requireSession();
  const userId = session.user.id;

  const [queue, projects, runs] = await Promise.all([
    loadQueue(userId),
    listProjectsWithProgress(userId),
    recentAgentRuns(userId, 8),
  ]);

  const tasks = queue.ok ? queue.tasks : [];
  const board = groupBoard(tasks);
  const load = loadByAgent(tasks);
  const projectRefs: ProjectRef[] = projects.map((p) => ({ id: p.id, name: p.name }));
  const projectsFor = (t: AgentTask) => linkProjects(t, projectRefs);
  const sheetLink = agentsSheetUrl();

  // "Could be worked on": idea rows, plus projects that are slipping and have no agent row in flight.
  const busy = new Set(tasks.filter((t) => t.lane === "open" || t.lane === "running").flatMap((t) => projectsFor(t).map((p) => p.id)));
  const now = new Date();
  const slipping = projects
    .map((p) => ({ p, health: computeProjectHealth({ total: p.taskCount, completed: p.completedCount, createdAt: p.createdAt, dueDate: p.dueDate, now }) }))
    .filter(({ p, health }) => !busy.has(p.id) && (health.status === "behind" || health.status === "at_risk" || health.status === "not_started"))
    .slice(0, 6);

  const disabledReason = !queue.ok ? queue.message : queue.canWrite ? null : "Sign out and back in with Google to let the app add rows.";

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-serif text-4xl font-extrabold uppercase tracking-wide">My agents</h1>
          <p className="mt-1 text-sm text-muted">Who is working on what, what needs you, and what could be picked up next.</p>
        </div>
        <div className="flex gap-4 text-sm">
          <Link href="/agents/guidelines" className="underline">
            Operating guidelines
          </Link>
          {sheetLink && (
            <a href={sheetLink} target="_blank" rel="noopener noreferrer" className="underline">
              Open the bridge sheet
            </a>
          )}
        </div>
      </div>

      {!queue.ok && (
        <Card className="border-warning">
          <p className="font-medium">The task board isn&apos;t connected yet</p>
          <p className="mt-1 text-sm text-muted">{queue.message}</p>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {AGENT_ROSTER.map((a) => {
          const l = load[a.key];
          return (
            <Card key={a.key}>
              <div className="flex items-center gap-2">
                <span className={`size-2.5 rounded-full ${a.dot}`} aria-hidden />
                <p className="text-lg font-semibold">{a.name}</p>
                <span className="eyebrow ml-auto">{a.role}</span>
              </div>
              <p className="mt-2 text-sm">
                {l.running} running · {l.open} queued{l.needsYou ? ` · ${l.needsYou} need you` : ""}
              </p>
              <ul className="mt-2 space-y-0.5 text-xs text-muted">
                {a.lane.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-muted-soft">{a.checks}</p>
            </Card>
          );
        })}
      </div>

      {board.needs_you.length > 0 && (
        <Column title="Needs you" hint="" tasks={board.needs_you} projectsFor={projectsFor} />
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <Column title="Queued" hint="Nothing waiting to be picked up." tasks={board.open} projectsFor={projectsFor} />
        <Column title="Running" hint="No agent is working on a row right now." tasks={board.running} projectsFor={projectsFor} />
        <Column title="Done lately" hint="Finished rows show here." tasks={board.done} projectsFor={projectsFor} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <HandOffForm projects={projectRefs} disabledReason={disabledReason} />

        <div className="space-y-5">
          <Card>
            <p className="eyebrow">Could be worked on</p>
            {board.idea.length === 0 && slipping.length === 0 ? (
              <p className="mt-3 text-sm text-muted">Nothing slipping, and no ideas parked. Add a row with Type &quot;Idea&quot; to park one.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {board.idea.map((t) => (
                  <li key={t.id}>
                    <span className="font-medium">Idea · </span>
                    {t.task}
                  </li>
                ))}
                {slipping.map(({ p, health }) => (
                  <li key={p.id}>
                    <Link href={`/projects/${p.id}`} className="font-medium underline">
                      {p.name}
                    </Link>
                    <span className={`ml-2 text-xs ${STATUS_META[health.status].text}`}>{STATUS_META[health.status].label}</span>
                    <span className="block text-xs text-muted">No agent is on it yet.</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <p className="eyebrow">Project briefs</p>
            <p className="mt-1 text-sm text-muted">
              Writes one short row per project (brief, due date, status, next step) to the sheet&apos;s Context tab. Agents read
              that row instead of a whole history, which keeps each task small and cheap.
            </p>
            <div className="mt-3">
              <ContextSyncButton disabled={Boolean(disabledReason)} />
            </div>
          </Card>

          <Card>
            <p className="eyebrow">In the background</p>
            <ul className="mt-3 space-y-1.5 text-sm">
              {backgroundJobs().map((j) => (
                <li key={j.name}>
                  {j.name}
                  <span className="block text-xs text-muted">{j.when}</span>
                </li>
              ))}
            </ul>
            <p className="eyebrow mt-4">App agents, last 24 hours</p>
            <ul className="mt-2 space-y-1 text-sm">
              {runs.length === 0 && <li className="text-muted">No runs in the last 24 hours.</li>}
              {runs.map((r) => (
                <li key={r.id}>
                  {r.agent} · {r.status}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
