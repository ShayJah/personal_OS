"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { PLATFORMS, fit, platformByKey, type PlatformKey } from "@/lib/media/platforms";
import type { ContentIdea } from "@/lib/media/demo";
import { PlatformMark } from "./platform-mark";

/**
 * One caption, planned for several platforms at once, with a live length check for each.
 * Posting is switched off: no accounts are connected and nothing here leaves the page.
 */
export function Composer({ ideas }: { ideas: ContentIdea[] }) {
  const [text, setText] = useState(
    "3 things I automated this month 👇\n\n1. My weekly plan\n2. Client follow-ups\n3. Content ideas\n\nWhich one should I break down next?"
  );
  const [picked, setPicked] = useState<PlatformKey[]>(["instagram", "tiktok", "linkedin"]);
  const [preview, setPreview] = useState<PlatformKey>("instagram");
  const [copied, setCopied] = useState(false);

  const fits = useMemo(() => picked.map((k) => ({ key: k, ...fit(text, k) })), [text, picked]);
  const shown = picked.includes(preview) ? preview : picked[0];
  const anyOver = fits.some((f) => f.over);

  function toggle(key: PlatformKey) {
    setPicked((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0">
        <div className="flex flex-wrap gap-1.5">
          {ideas.slice(0, 4).map((idea) => (
            <button
              key={idea.id}
              type="button"
              onClick={() => {
                setText(`${idea.hook}\n\n${idea.angle}.`);
                setPicked(idea.platforms);
              }}
              className="rounded-full border border-border bg-background/60 px-3 py-1 text-xs text-muted transition hover:border-caramel/60 hover:text-foreground"
            >
              Start from: {idea.hook}
            </button>
          ))}
        </div>

        <label htmlFor="composer-text" className="sr-only">
          Caption
        </label>
        <textarea
          id="composer-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={8}
          className="mt-3 w-full resize-y rounded-2xl border border-border bg-surface p-4 text-[15px] leading-relaxed outline-none transition focus:border-caramel"
        />

        <p className="mt-4 text-xs text-muted">Post to</p>
        <ul className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {PLATFORMS.map((p) => {
            const on = picked.includes(p.key);
            const f = fit(text, p.key);
            const share = Math.min(1, f.used / f.limit);
            return (
              <li key={p.key}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(p.key)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition active:scale-[0.98]",
                    on ? "border-foreground/20 bg-surface shadow-sm" : "border-dashed border-border text-muted"
                  )}
                >
                  <PlatformMark platform={p.key} dim={!on} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{p.name}</span>
                    <span className="mt-1 block h-1 overflow-hidden rounded-full bg-surface-sunken">
                      <span
                        className={cn("block h-full rounded-full transition-[width] duration-300", f.over ? "bg-danger" : "bg-success")}
                        style={{ width: `${Math.max(3, share * 100)}%` }}
                      />
                    </span>
                  </span>
                  <span className={cn("font-mono text-[11px] tabular-nums", f.over ? "text-danger" : "text-muted-soft")}>
                    {f.over ? `-${-f.left}` : f.left}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="min-w-0">
        <div className="flex gap-1">
          {picked.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setPreview(k)}
              className={cn("rounded-full px-2.5 py-1 text-xs transition", k === shown ? "bg-night text-[color:var(--oat-on-night)]" : "text-muted hover:bg-foreground/5")}
            >
              {platformByKey(k).mark}
            </button>
          ))}
        </div>

        {shown ? (
          <article key={shown} className="fx-pop mt-2 overflow-hidden rounded-2xl border border-border bg-surface">
            <header className="flex items-center gap-2 px-3 py-2.5">
              <span className="size-7 rounded-full bg-gradient-to-br from-caramel to-accent" />
              <span className="text-sm font-semibold">you</span>
              <span className="ml-auto">
                <PlatformMark platform={shown} />
              </span>
            </header>
            {shown !== "x" && shown !== "threads" && shown !== "linkedin" && (
              <div className="media-placeholder relative grid aspect-[4/5] place-items-center bg-night text-[color:var(--oat-on-night)]/50">
                <span className="text-xs">Your {platformByKey(shown).formats[0].toLowerCase()} goes here</span>
              </div>
            )}
            <p className="whitespace-pre-wrap break-words px-3 py-3 text-[13px] leading-relaxed">
              {[...text].slice(0, platformByKey(shown).limit).join("")}
              {fit(text, shown).over && <span className="bg-danger/15 text-danger">{[...text].slice(platformByKey(shown).limit).join("")}</span>}
            </p>
          </article>
        ) : (
          <p className="mt-3 text-sm text-muted">Pick a platform to see the preview.</p>
        )}

        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={copy}
            className="flex-1 rounded-xl border border-border bg-surface px-3 py-2 text-sm transition hover:border-border-strong"
          >
            {copied ? "Copied" : "Copy caption"}
          </button>
          <button
            type="button"
            disabled
            title="Posting is off until you connect accounts"
            className="flex-1 cursor-not-allowed rounded-xl bg-night px-3 py-2 text-sm text-[color:var(--oat-on-night)] opacity-50"
          >
            Schedule
          </button>
        </div>
        <p className="mt-2 text-[11px] leading-snug text-muted-soft">
          {anyOver ? "Shorten the caption where it runs over. " : ""}Posting is off. No accounts are connected, so nothing leaves this page.
        </p>
      </div>
    </div>
  );
}
