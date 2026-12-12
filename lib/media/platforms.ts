/** The platforms the composer can plan for. Limits are the caption (or title) length each one allows. */
export type PlatformKey = "instagram" | "tiktok" | "shorts" | "linkedin" | "x" | "threads";

export interface Platform {
  key: PlatformKey;
  name: string;
  /** Two-letter mark, so no brand logos are needed. */
  mark: string;
  limit: number;
  /** What the limit applies to. */
  limitOf: string;
  formats: string[];
  color: string;
}

export const PLATFORMS: Platform[] = [
  { key: "instagram", name: "Instagram", mark: "IG", limit: 2200, limitOf: "caption", formats: ["Reel", "Carousel", "Story"], color: "var(--violet)" },
  { key: "tiktok", name: "TikTok", mark: "TT", limit: 2200, limitOf: "caption", formats: ["Video"], color: "var(--night)" },
  { key: "shorts", name: "YouTube Shorts", mark: "YT", limit: 100, limitOf: "title", formats: ["Short"], color: "var(--danger)" },
  { key: "linkedin", name: "LinkedIn", mark: "IN", limit: 3000, limitOf: "post", formats: ["Post", "Carousel"], color: "var(--info)" },
  { key: "x", name: "X", mark: "X", limit: 280, limitOf: "post", formats: ["Post", "Thread"], color: "var(--foreground)" },
  { key: "threads", name: "Threads", mark: "TH", limit: 500, limitOf: "post", formats: ["Post"], color: "var(--accent)" },
];

export const platformByKey = (key: PlatformKey) => PLATFORMS.find((p) => p.key === key)!;

/** How a caption fits a platform: characters used, and whether it runs over. */
export function fit(text: string, key: PlatformKey) {
  const p = platformByKey(key);
  const used = [...text].length;
  return { used, limit: p.limit, over: used > p.limit, left: p.limit - used };
}
