/**
 * Synthetic Queue rows for previewing the My Agents page without the bridge sheet.
 * Made-up tasks only: nothing here comes from a real sheet, client or person. This repo is public.
 * Shown when the sheet isn't connected, or when the page is opened with ?demo=1.
 */
import { parseQueue, QUEUE_HEADERS, type AgentTask } from "./board";

type Row = Partial<Record<(typeof QUEUE_HEADERS)[number], string>>;

/** Timestamps are relative to `now`, so the demo always looks fresh. */
function stamp(now: Date, hoursAgo: number): string {
  const d = new Date(now.getTime() - hoursAgo * 3600_000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function demoTasks(now = new Date()): AgentTask[] {
  const rows: Row[] = [
    { ID: "S-014", From: "Sheja", To: "Claude", Priority: "P1", Task: "Build the pricing section for the studio site", Status: "Picked up", Created: stamp(now, 5), Updated: stamp(now, 1) },
    { ID: "I-031", From: "Instinct", To: "Muse", Priority: "P2", Task: "Pull 5 reference accounts for the new carousel style", Status: "Picked up", Created: stamp(now, 7), Updated: stamp(now, 2) },
    { ID: "S-015", From: "Sheja", To: "Instinct", Priority: "P1", Task: "Confirm next week's client calls and send reminders", Status: "Waiting on Sheja", Result: "Two times are free on Tuesday. Pick one and I'll send the invite.", "Needs Sheja's yes": "Yes", Created: stamp(now, 9), Updated: stamp(now, 0.5) },
    { ID: "C-022", From: "Claude", To: "Gemini", Priority: "P2", Task: "First drafts of three outreach emails from the new template", Status: "New", Created: stamp(now, 3) },
    { ID: "S-016", From: "Sheja", To: "Claude", Priority: "P3", Task: "Write the onboarding guide for new interns", Status: "New", Created: stamp(now, 2) },
    { ID: "I-032", From: "Instinct", To: "Claude", Priority: "P2", Task: "Fix the date format on the weekly report export", Status: "New", Created: stamp(now, 1) },
    { ID: "M-009", From: "Muse", To: "Instinct", Priority: "P2", Task: "Schedule the content shoot once the shot list is approved", Status: "Blocked", Result: "Waiting for the shot list.", Created: stamp(now, 20), Updated: stamp(now, 6) },
    { ID: "S-012", From: "Sheja", To: "Claude", Priority: "P1", Task: "Animated end card for the video series", Status: "Done", Result: "Three versions rendered, links in the row.", Created: stamp(now, 30), Updated: stamp(now, 4) },
    { ID: "I-029", From: "Instinct", To: "Gemini", Priority: "P3", Task: "Summarize last week's meeting notes", Status: "Done", Result: "One-page summary added to the Context tab.", Created: stamp(now, 26), Updated: stamp(now, 8) },
    { ID: "C-020", From: "Claude", To: "Muse", Priority: "P2", Task: "Caption ideas for the launch post", Status: "Done", Result: "Twelve captions, three marked as favourites.", Created: stamp(now, 40), Updated: stamp(now, 12) },
    { ID: "S-011", From: "Sheja", To: "Instinct", Priority: "P2", Task: "Send the invoice reminders due this week", Status: "Done", Result: "Drafted and approved.", Created: stamp(now, 50), Updated: stamp(now, 22) },
    { ID: "S-017", From: "Sheja", To: "Claude", Type: "Idea", Priority: "P3", Task: "A projector view of the agent board for the office wall", Status: "New", Created: stamp(now, 4) },
  ];
  const header = [...QUEUE_HEADERS];
  return parseQueue([header, ...rows.map((r) => header.map((h) => r[h] ?? ""))]);
}
