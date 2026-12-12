import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { CountUp } from "@/components/fitness/count-up";
import { AreaOwnerBadge } from "@/components/agents/area-owner";
import { SectionTabs } from "@/components/layout/section-tabs";
import { PLATFORMS } from "@/lib/media/platforms";
import type { ContentIdea, PlannedPost } from "@/lib/media/demo";
import { Composer } from "./composer";
import { PlatformMark } from "./platform-mark";

const STAGES: { key: ContentIdea["stage"]; label: string }[] = [
  { key: "idea", label: "Ideas" },
  { key: "drafting", label: "Drafting" },
  { key: "ready", label: "Ready to post" },
];

const SOURCE_LABEL: Record<ContentIdea["source"], string> = { trend: "Trend", you: "Your idea", evergreen: "Evergreen" };

export function MediaView({ ideas, posts, now, timezone }: { ideas: ContentIdea[]; posts: PlannedPost[]; now: Date; timezone: string }) {
  const week = Array.from({ length: 7 }, (_, i) => i - 2);
  const dayLabel = (offset: number) =>
    new Intl.DateTimeFormat("en-US", { weekday: "short", day: "numeric", timeZone: timezone }).format(new Date(now.getTime() + offset * 86_400_000));
  const scheduled = posts.filter((p) => p.status === "scheduled").length;
  const posted = posts.filter((p) => p.status === "posted").length;

  const stats = [
    { label: "Ideas", value: ideas.filter((i) => i.stage === "idea").length },
    { label: "Drafting", value: ideas.filter((i) => i.stage === "drafting").length + posts.filter((p) => p.status === "draft").length },
    { label: "Scheduled", value: scheduled },
    { label: "Posted this week", value: posted },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl pb-20 md:pb-0">
      <section className="relative isolate overflow-hidden rounded-[2rem] bg-night px-5 py-6 text-[color:var(--oat-on-night)] sm:px-9 sm:py-9">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p className="eyebrow !text-[color:var(--oat-on-night)]/55">Media · demo content</p>
          <AreaOwnerBadge href="/media" onDark />
        </div>
        <h1 className="mt-2 font-serif text-5xl font-extrabold uppercase leading-[0.95] tracking-wide sm:text-6xl">Media</h1>
        <p className="mt-3 max-w-xl text-lg leading-snug">Ideas, one caption for every platform, and the week&apos;s posts in one place.</p>
        <dl className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {stats.map((s, i) => (
            <div key={s.label} className="fx-rise rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3" style={{ "--d": 120 + i * 70 } as CSSProperties}>
              <dt className="text-[11px] text-[color:var(--oat-on-night)]/55">{s.label}</dt>
              <dd className="mt-0.5 font-mono text-3xl font-medium tabular-nums">
                <CountUp value={s.value} delay={200 + i * 80} />
              </dd>
            </div>
          ))}
        </dl>
        <MediaOrbit />
      </section>

      <div className="mt-5">
        <SectionTabs
          tabs={[
            { id: "ideas", label: "Ideas" },
            { id: "compose", label: "Compose" },
            { id: "week", label: "This week" },
            { id: "accounts", label: "Accounts" },
          ]}
        />
      </div>

      <p className="mb-4 rounded-2xl border border-dashed border-border-strong bg-surface/60 px-4 py-3 text-sm text-muted">
        These are made-up examples. Nothing here posts anywhere or connects to an account yet.
      </p>

      <section id="ideas" data-tab-panel data-active className="scroll-mt-20">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {STAGES.map((stage) => {
            const items = ideas.filter((i) => i.stage === stage.key);
            return (
              <div key={stage.key} className="rounded-3xl bg-surface-sunken/50 p-3">
                <div className="flex items-baseline justify-between px-1.5 pb-2">
                  <p className="eyebrow">{stage.label}</p>
                  <span className="font-mono text-xs text-muted">{items.length}</span>
                </div>
                <ul className="space-y-2.5">
                  {items.map((idea, i) => (
                    <li
                      key={idea.id}
                      className="fx-rise ag-lift rounded-2xl border border-border bg-surface p-4"
                      style={{ "--d": 80 + i * 70 } as CSSProperties}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
                            idea.source === "trend" ? "bg-violet-soft text-violet" : idea.source === "you" ? "bg-accent-soft text-accent" : "bg-success-soft text-success"
                          )}
                        >
                          {SOURCE_LABEL[idea.source]}
                        </span>
                        <span className="flex gap-0.5" aria-label={`Strength ${idea.score} of 5`}>
                          {Array.from({ length: 5 }, (_, n) => (
                            <span key={n} className={cn("h-1.5 w-3 rounded-full", n < idea.score ? "bg-caramel" : "bg-surface-sunken")} />
                          ))}
                        </span>
                      </div>
                      <p className="mt-2.5 font-medium leading-snug">{idea.hook}</p>
                      <p className="mt-1 text-[13px] leading-snug text-muted">{idea.angle}</p>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="text-[11px] text-muted-soft">{idea.format}</span>
                        <span className="flex -space-x-1">
                          {idea.platforms.map((p) => (
                            <PlatformMark key={p} platform={p} className="ring-2 ring-surface" />
                          ))}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      <section id="compose" data-tab-panel className="scroll-mt-20">
        <Card className="rounded-3xl p-5 sm:p-7">
          <p className="eyebrow">Compose once, post everywhere</p>
          <div className="mt-4">
            <Composer ideas={ideas} />
          </div>
        </Card>
      </section>

      <section id="week" data-tab-panel className="scroll-mt-20">
        <Card className="rounded-3xl p-5 sm:p-7">
          <p className="eyebrow">This week</p>
          <ol className="no-scrollbar mt-4 grid auto-cols-[minmax(8.5rem,1fr)] grid-flow-col gap-2 overflow-x-auto pb-1">
            {week.map((offset) => {
              const dayPosts = posts.filter((p) => p.day === offset).sort((a, b) => a.hour - b.hour);
              const isToday = offset === 0;
              return (
                <li key={offset} className={cn("min-h-40 rounded-2xl border p-2.5", isToday ? "border-caramel bg-accent-soft/40" : "border-border bg-background/50")}>
                  <p className={cn("text-xs", isToday ? "font-semibold text-foreground" : "text-muted")}>{isToday ? "Today" : dayLabel(offset)}</p>
                  <ul className="mt-2 space-y-1.5">
                    {dayPosts.map((post) => (
                      <li
                        key={post.id}
                        className={cn(
                          "rounded-xl border px-2 py-1.5 text-[12px] leading-snug",
                          post.status === "posted" ? "border-transparent bg-success-soft/70" : post.status === "scheduled" ? "border-border bg-surface" : "border-dashed border-border-strong bg-transparent"
                        )}
                      >
                        <span className="block font-mono text-[10px] text-muted">
                          {String(post.hour).padStart(2, "0")}:00 · {post.status}
                        </span>
                        <span className="line-clamp-2">{post.title}</span>
                        <span className="mt-1 flex gap-0.5">
                          {post.platforms.map((p) => (
                            <PlatformMark key={p} platform={p} className="size-4 text-[7px]" />
                          ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ol>
        </Card>
      </section>

      <section id="accounts" data-tab-panel className="scroll-mt-20">
        <Card className="rounded-3xl p-5 sm:p-7">
          <p className="eyebrow">Accounts</p>
          <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {PLATFORMS.map((p) => (
              <li key={p.key} className="flex items-center gap-3 rounded-2xl border border-border bg-background/50 px-3 py-3">
                <PlatformMark platform={p.key} className="size-8 rounded-lg text-[11px]" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{p.name}</span>
                  <span className="block text-[11px] text-muted">
                    {p.formats.join(", ")} · {p.limit.toLocaleString("en-US")} character {p.limitOf}
                  </span>
                </span>
                <span className="rounded-full bg-surface-sunken px-2 py-0.5 text-[11px] text-muted">Not connected</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted-soft">Connecting an account needs your go-ahead first. Until then, captions are for copying.</p>
        </Card>
      </section>
    </div>
  );
}

/** A quiet graphic for the hero: platform marks circling a centre, like the agents orbit. */
function MediaOrbit() {
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true" className="pointer-events-none absolute -right-10 -top-6 hidden size-64 opacity-70 md:block">
      <g className="ag-spin" style={{ "--ag-spin": "60s" } as CSSProperties}>
        <circle cx="100" cy="100" r="74" fill="none" stroke="rgba(235,227,211,0.12)" strokeDasharray="2 6" />
        {PLATFORMS.map((p, i) => {
          const a = (i / PLATFORMS.length) * Math.PI * 2;
          return <circle key={p.key} cx={100 + Math.cos(a) * 74} cy={100 + Math.sin(a) * 74} r="5" fill={p.key === "x" || p.key === "tiktok" ? "var(--oat-on-night)" : p.color} opacity="0.85" />;
        })}
      </g>
      <circle cx="100" cy="100" r="30" fill="none" stroke="var(--violet-bright)" strokeOpacity="0.5" className="ag-halo" />
      <path d="M90 88v24l20-12Z" fill="var(--violet-bright)" opacity="0.8" />
    </svg>
  );
}
