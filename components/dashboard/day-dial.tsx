import type { CSSProperties, ReactNode } from "react";

export interface DialRing {
  key: string;
  label: string;
  /** 0..1; more than 1 draws a full ring. */
  fraction: number;
  /** The ring colour, from the brand tokens. */
  color: string;
  /** Short value shown in the legend, like "2/3". */
  value: string;
}

const RADII = [88, 73, 58, 43];
const STROKE = 10;

/** The day at a glance on the hero: up to four rings that fill once as the page loads, then hold still. */
export function DayDial({ rings, children, label }: { rings: DialRing[]; children?: ReactNode; label: string }) {
  return (
    <figure className="mx-auto w-full max-w-[17rem]">
      <div className="relative aspect-square" role="img" aria-label={label}>
        <svg viewBox="0 0 200 200" className="size-full overflow-visible">
          {rings.slice(0, 4).map((r, i) => {
            const f = Math.max(0, Math.min(1, r.fraction));
            const style = { "--d": 250 + i * 170 } as CSSProperties;
            return (
              <g key={r.key} transform="rotate(-90 100 100)">
                <circle cx="100" cy="100" r={RADII[i]} fill="none" stroke="var(--surface-sunken)" strokeWidth={STROKE} />
                {f > 0.005 && (
                    <circle
                      className="fx-ring"
                      style={style}
                      cx="100"
                      cy="100"
                      r={RADII[i]}
                      fill="none"
                      stroke={r.color}
                      strokeWidth={STROKE}
                      strokeLinecap="round"
                      pathLength={1}
                      strokeDasharray={`${f} 1`}
                    />
                )}
              </g>
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
      </div>
      <figcaption className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2">
        {rings.slice(0, 4).map((r) => (
          <span key={r.key} className="flex items-center gap-2 text-xs text-muted">
            <span className="size-2 shrink-0 rounded-full" style={{ background: r.color }} />
            <span className="flex-1">{r.label}</span>
            <span className="font-mono tabular-nums text-foreground">{r.value}</span>
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
