/** What runs on a schedule without anyone asking: the app's own crons plus the outside agents' check-ins. */
import vercel from "@/vercel.json";
import { AGENT_ROSTER } from "./roster";

const CRON_LABELS: Record<string, string> = {
  "/api/cron/daily-brief": "Daily brief: proposes today's priorities",
  "/api/cron/sheet-sync": "CRM sheet sync",
  "/api/cron/hevy-sync": "Hevy workouts sync",
  "/api/cron/home-digest": "Home base digest: shipped this week",
  "/api/cron/google-health-sync": "Fitbit and scale sync",
  "/api/cron/morning-outreach": "Morning outreach drafts",
};

export interface BackgroundJob {
  name: string;
  who: string;
  when: string;
}

/** Vercel cron schedules are UTC. "0 13 * * *" -> "Daily at 13:00 UTC". Anything fancier is shown as written. */
export function describeCron(schedule: string): string {
  const m = /^(\d{1,2}) (\d{1,2}) \* \* \*$/.exec(schedule.trim());
  if (!m) return schedule;
  return `Daily at ${m[2].padStart(2, "0")}:${m[1].padStart(2, "0")} UTC`;
}

export function backgroundJobs(): BackgroundJob[] {
  const crons = (vercel.crons ?? []).map((c) => ({
    name: CRON_LABELS[c.path] ?? c.path,
    who: "This app",
    when: describeCron(c.schedule),
  }));
  const checkIns = AGENT_ROSTER.map((a) => ({ name: `${a.name} reads the bridge sheet`, who: a.name, when: a.checks }));
  return [...checkIns, ...crons];
}
