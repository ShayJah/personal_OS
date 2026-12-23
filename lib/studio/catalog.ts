import type { PlanKey, StageKey } from "./types";

/** The pipeline, left to right. `owner` is who moves a card out of the stage. */
export const STAGES: { key: StageKey; label: string; owner: "creator" | "you" | "client" | "auto"; hint: string }[] = [
  { key: "script", label: "Script", owner: "creator", hint: "Hook and shot list written" },
  { key: "shoot", label: "Shoot", owner: "creator", hint: "Filmed or designed" },
  { key: "edit", label: "Edit", owner: "creator", hint: "Cut, captions and music" },
  { key: "qa", label: "QA", owner: "creator", hint: "Safe zones, spelling, export" },
  { key: "review", label: "Your yes", owner: "you", hint: "You check it before the client sees it" },
  { key: "client", label: "Client", owner: "client", hint: "Waiting on the client's approval, 48 hours" },
  { key: "scheduled", label: "Scheduled", owner: "auto", hint: "Approved and booked to post" },
  { key: "posted", label: "Posted", owner: "auto", hint: "Live" },
];

export const STAGE_INDEX: Record<StageKey, number> = Object.fromEntries(STAGES.map((s, i) => [s.key, i])) as Record<
  StageKey,
  number
>;

export const stageLabel = (key: StageKey) => STAGES[STAGE_INDEX[key]].label;

/** What the client reads for each stage. They never see the team's inside steps one by one. */
export function clientStatus(stage: StageKey, hasChanges: boolean): { label: string; tone: "work" | "you" | "set" | "done" } {
  if (hasChanges) return { label: "Making your changes", tone: "work" };
  switch (stage) {
    case "script":
      return { label: "Writing", tone: "work" };
    case "shoot":
      return { label: "Filming", tone: "work" };
    case "edit":
    case "qa":
    case "review":
      return { label: "Editing", tone: "work" };
    case "client":
      return { label: "Ready for you", tone: "you" };
    case "scheduled":
      return { label: "Scheduled", tone: "set" };
    case "posted":
      return { label: "Posted", tone: "done" };
  }
}

/** cobuu's plans: one price per pod, billed every 4 weeks, in Canadian dollars. From the cobuu plan, section 2. */
export const PLANS: Record<PlanKey, { name: string; weeklyCents: number; perWeek: string; pods: number }> = {
  starter: { name: "Local Starter", weeklyCents: 25_000, perWeek: "1 video + 1 carousel", pods: 0.5 },
  lite: { name: "Lite", weeklyCents: 50_000, perWeek: "2 videos + 2 carousels", pods: 1 },
  core: { name: "Core", weeklyCents: 100_000, perWeek: "4 videos + 4 carousels", pods: 2 },
  plus: { name: "Plus", weeklyCents: 150_000, perWeek: "6 videos + 6 carousels and a monthly report", pods: 3 },
};

/** The trial is two weeks of the plan, paid before work starts. */
export const trialCents = (plan: PlanKey) => PLANS[plan].weeklyCents * 2;

/** One invoice every 4 weeks. */
export const cycleCents = (plan: PlanKey) => PLANS[plan].weeklyCents * 4;

/** Monthly revenue a plan brings in: 52 weeks over 12 months. */
export const monthlyCents = (plan: PlanKey) => Math.round((PLANS[plan].weeklyCents * 52) / 12);

export const MRR_GOAL_CENTS = 1_000_000;

export const EXTRA_CLIP_CENTS = 10_000;

/** How long a client has to approve before the team follows up. */
export const APPROVAL_HOURS = 48;

export function cad(cents: number, { exact = false }: { exact?: boolean } = {}) {
  return new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: exact || cents % 100 !== 0 ? 2 : 0,
    minimumFractionDigits: exact ? 2 : 0,
  }).format(cents / 100);
}

/** The studio runs on Kelowna time. */
export const STUDIO_TZ = "America/Vancouver";
