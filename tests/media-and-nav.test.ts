import { describe, expect, it } from "vitest";
import { fit, PLATFORMS } from "@/lib/media/platforms";
import { AREA_OWNERS, areasFor } from "@/lib/my-agents/areas";
import { readFileSync } from "node:fs";
import { NAV_GROUPS, TAB_ITEMS, isActive, locate } from "@/components/layout/nav-items";
import { cronUtcMinutes } from "@/lib/my-agents/background";

describe("fit", () => {
  it("counts characters against each platform's limit", () => {
    expect(fit("hello", "x")).toEqual({ used: 5, limit: 280, over: false, left: 275 });
    expect(fit("a".repeat(101), "shorts").over).toBe(true);
  });
  it("counts an emoji as one character", () => {
    expect(fit("👇", "x").used).toBe(1);
  });
  it("covers six platforms with unique marks", () => {
    expect(new Set(PLATFORMS.map((p) => p.mark)).size).toBe(PLATFORMS.length);
  });
});

describe("area owners", () => {
  const navHrefs = new Set(NAV_GROUPS.flatMap((g) => g.items.map((i) => i.href)));
  it("only points at areas that are in the navigation", () => {
    for (const a of AREA_OWNERS) expect(navHrefs.has(a.href)).toBe(true);
  });
  it("keeps Instinct on the calendar as the one live owner", () => {
    expect(AREA_OWNERS.filter((a) => a.live).map((a) => `${a.agent}:${a.href}`)).toEqual(["instinct:/calendar"]);
    expect(areasFor("muse").map((a) => a.href)).toContain("/media");
  });
});

describe("navigation", () => {
  it("lists each page once", () => {
    const all = NAV_GROUPS.flatMap((g) => g.items.map((i) => i.href));
    expect(new Set(all).size).toBe(all.length);
  });
  it("keeps the phone bar to four tabs that are all in the full list", () => {
    const all = new Set(NAV_GROUPS.flatMap((g) => g.items.map((i) => i.href)));
    expect(TAB_ITEMS).toHaveLength(4);
    for (const t of TAB_ITEMS) expect(all.has(t.href)).toBe(true);
  });
  it("matches a page and its subpages, not lookalikes", () => {
    expect(isActive("/tasks/123", "/tasks")).toBe(true);
    expect(isActive("/tasks", "/tasks")).toBe(true);
    expect(isActive("/tasksx", "/tasks")).toBe(false);
  });
  it("places a page and its subpages on the map, and leaves settings off it", () => {
    expect(locate("/today")?.item.label).toBe("Today");
    expect(locate("/projects/abc")).toMatchObject({ group: { label: "Work" }, item: { href: "/projects" } });
    expect(locate("/settings")).toBeNull();
  });
  it("gives every page a one-line job and every group a hint", () => {
    for (const g of NAV_GROUPS) {
      expect(g.hint.length).toBeGreaterThan(0);
      for (const i of g.items) expect(i.blurb.length).toBeGreaterThan(0);
    }
  });
  it("protects every page on the map behind sign-in", () => {
    const proxy = readFileSync("proxy.ts", "utf8");
    for (const g of NAV_GROUPS) for (const i of g.items) expect(proxy).toContain(`"${i.href}"`);
  });
});

describe("autopilot times", () => {
  it("reads plain daily cron schedules as minutes after midnight UTC", () => {
    expect(cronUtcMinutes("30 12 * * *")).toBe(750);
    expect(cronUtcMinutes("0 13 * * *")).toBe(780);
    expect(cronUtcMinutes("*/5 * * * *")).toBeNull();
  });
});
