import type { PlatformKey } from "./platforms";

/** Made-up content for the Media preview. Nothing here is read from, or sent to, any platform. */
export interface ContentIdea {
  id: string;
  hook: string;
  angle: string;
  format: string;
  platforms: PlatformKey[];
  source: "trend" | "you" | "evergreen";
  /** 1–5, how strong the idea looks. */
  score: number;
  stage: "idea" | "drafting" | "ready";
}

export interface PlannedPost {
  id: string;
  title: string;
  platforms: PlatformKey[];
  /** Days from today, and hour of day. */
  day: number;
  hour: number;
  status: "draft" | "scheduled" | "posted";
}

export const DEMO_IDEAS: ContentIdea[] = [
  { id: "i1", hook: "3 things I automated this month", angle: "Screen-record each one, 5 seconds apiece", format: "Reel", platforms: ["instagram", "tiktok", "shorts"], source: "trend", score: 5, stage: "drafting" },
  { id: "i2", hook: "A day in my week, planned by AI", angle: "Time-lapse of the calendar filling in", format: "Video", platforms: ["tiktok", "instagram"], source: "you", score: 4, stage: "idea" },
  { id: "i3", hook: "What I learned shipping a side project", angle: "Five slides, one lesson each", format: "Carousel", platforms: ["linkedin", "instagram"], source: "evergreen", score: 4, stage: "ready" },
  { id: "i4", hook: "Before and after: my dashboard", angle: "Split screen, old against new", format: "Short", platforms: ["shorts", "x", "threads"], source: "you", score: 3, stage: "idea" },
  { id: "i5", hook: "The tools I use to run my week", angle: "Desk shot, quick cuts per tool", format: "Reel", platforms: ["instagram", "tiktok"], source: "trend", score: 3, stage: "idea" },
  { id: "i6", hook: "One habit that changed my mornings", angle: "Talking head, under 30 seconds", format: "Video", platforms: ["tiktok", "shorts", "threads"], source: "evergreen", score: 2, stage: "idea" },
];

export const DEMO_POSTS: PlannedPost[] = [
  { id: "p1", title: "Side project lessons", platforms: ["linkedin", "instagram"], day: 0, hour: 9, status: "scheduled" },
  { id: "p2", title: "3 things I automated", platforms: ["instagram", "tiktok", "shorts"], day: 1, hour: 18, status: "draft" },
  { id: "p3", title: "Studio tour teaser", platforms: ["instagram"], day: 3, hour: 12, status: "scheduled" },
  { id: "p4", title: "Weekly wins thread", platforms: ["x", "threads"], day: 4, hour: 8, status: "draft" },
  { id: "p5", title: "Morning routine", platforms: ["tiktok"], day: -2, hour: 7, status: "posted" },
  { id: "p6", title: "Desk setup", platforms: ["instagram", "threads"], day: -1, hour: 19, status: "posted" },
];
