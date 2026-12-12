import type { CSSProperties, ReactNode } from "react";

export interface DialRing {
  key: string;
  label: string;
  /** 0..1; more than 1 draws a full ring. */
  fraction: number;
  /** A colour that reads on the dark night panel. */
  color: string;
  /** Short value shown in the legend, like "2/3". */
  value: string;
}

const RADII = [88, 73, 58, 43];
const STROKE = 10;

/** The day at a glance on the dark hero: up to four rings that fill as the day gets done. */
export function DayDial({ rings, children, label }: { rings: DialRing[]; children?: ReactNode; label: string }) {
  return (
    <figure className="mx-auto w-full max-w-[17rem]">
      <div className="relative aspect-square" role="img" aria-label={label}>
        <svg viewBox="0 0 200 200" className="ag-breathe size-full overflow-visible">
          <defs>
            <filter id="day-dial-glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3.5" />
            </filter>
          </defs>
          <circle cx="100" cy="100" r="99" fill="none" stroke="rgba(235,227,211,0.07)" strokeDasharray="1 5" />
          {rings.slice(0, 4).map((r, i) => {
            const f = Math.max(0, Math.min(1, r.fraction));
            const style = { "--d": 250 + i * 170 } as CSSProperties;
            return (
              <g key={r.key} transform="rotate(-90 100 100)">
                <circle cx="100" cy="100" r={RADII[i]} fill="none" stroke="rgba(235,227,211,0.08)" strokeWidth={STROKE} />
                {f > 0.005 && (
                  <>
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
                      opacity={0.45}
                      filter="url(#day-dial-glow)"
                    />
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
                  </>
                )}
              </g>
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
      </div>
      <figcaption className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2">
        {rings.slice(0, 4).map((r) => (
          <span key={r.key} className="flex items-center gap-2 text-xs text-[color:var(--oat-on-night)]/70">
            <span className="size-2 shrink-0 rounded-full" style={{ background: r.color }} />
            <span className="flex-1">{r.label}</span>
            <span className="font-mono tabular-nums text-[color:var(--oat-on-night)]">{r.value}</span>
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
