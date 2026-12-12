/**
 * Renders the three rebuilt pages to HTML with made-up data, so a broken import, a missing view or a
 * crash in a page shows up in the tests instead of on the phone. Server actions are stubbed: nothing
 * here touches the database or the sheet.
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { demoTasks } from "@/lib/my-agents/demo";
import { DEMO_IDEAS, DEMO_POSTS } from "@/lib/media/demo";

const stub = () => async () => ({ status: "idle" as const });
vi.mock("../app/(app)/today/actions", () => ({
  toggleHabit: stub(),
  acceptDailyBrief: stub(),
  dismissNotification: stub(),
  quickAddTask: stub(),
  saveTodayPriorities: stub(),
}));
vi.mock("../app/(app)/tasks/actions", () => ({ toggleTaskAction: stub() }));
vi.mock("../app/(app)/agents/actions", () => ({ handOffTasks: stub(), syncProjectContext: stub() }));

const now = new Date("2026-12-12T17:30:00Z");

describe("Home", () => {
  it("fits the day into four tiles and maps every area", async () => {
    const { HomeView } = await import("../app/(app)/dashboard/home-view");
    const html = renderToStaticMarkup(
      createElement(HomeView, {
        firstName: "Sheja",
        now,
        timezone: "America/Edmonton",
        dueToday: 3,
        overdue: 1,
        nextEvent: { title: "Study block", startAt: new Date("2026-12-12T19:00:00Z") },
        eventsLeft: 2,
        recovery: "steady",
        body: { weightKg: 72.4, bodyFatPct: null, lastDate: "2026-12-12", weekChangeKg: -0.3 },
        agents: { needsYou: 1, working: 2, pendingDrafts: 2 },
      })
    );
    expect(html).toContain("Good morning, Sheja");
    for (const area of ["Work", "Life", "Team", "Tools"]) expect(html).toContain(`id="${area.toLowerCase()}"`);
    expect(html).toContain('href="/today"');
    expect(html).toContain("3 waiting on your yes");
    expect(html).not.toMatch(/Proposed for/);
  });
});

describe("Today", () => {
  it("renders its four views", async () => {
    const { TodayView } = await import("../app/(app)/today/today-view");
    const html = renderToStaticMarkup(
      createElement(TodayView, {
        now,
        timezone: "America/Edmonton",
        priorities: ["Finish the machine architecture review"],
        tasks: [{ id: "t1", title: "Send the invoice", daysOverdue: 1 }],
        dueTodayCount: 2,
        overdueCount: 1,
        openTaskCount: 9,
        habits: [{ id: "h1", name: "Read 20 minutes", done: false, streak: 4 }],
        notifications: [],
        events: [{ id: "e1", title: "Study block", location: null, startAt: new Date("2026-12-12T19:00:00Z") }],
        followUps: { total: 0, records: [] },
      })
    );
    for (const view of ["Focus", "Schedule", "Habits", "Follow-ups"]) expect(html).toContain(view);
    expect(html).toContain("Study block");
  });
});

describe("My agents", () => {
  it("renders the five views with no row IDs or priority badges", async () => {
    const { AgentsView } = await import("../app/(app)/agents/agents-view");
    const tasks = demoTasks(now);
    const html = renderToStaticMarkup(
      createElement(AgentsView, {
        tasks,
        projects: [],
        slipping: [],
        runs: [],
        jobs: [],
        autopilot: [{ name: "Daily brief", who: "This app", time: "6:00 AM", minutes: 360 }],
        pendingDrafts: 1,
        spend: 0.12,
        spendCap: 1,
        shipped: [],
        sheetLink: null,
        disabledReason: null,
        demo: { reason: "Test." },
      })
    );
    for (const view of ["Team", "Work", "Up for grabs", "Autopilot", "Cheat sheets"]) expect(html).toContain(view);
    expect(html).toContain("Hand off a task");
    expect(html).not.toContain(tasks[0].id);
    expect(html).not.toMatch(/>P[123]</);
  });
});

describe("Media", () => {
  it("renders on the calm header with its views", async () => {
    const { MediaView } = await import("@/components/media/media-view");
    const html = renderToStaticMarkup(createElement(MediaView, { ideas: DEMO_IDEAS, posts: DEMO_POSTS, now, timezone: "UTC" }));
    expect(html).toContain("Compose");
    expect(html).not.toContain("bg-night");
  });
});
