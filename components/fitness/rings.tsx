import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface RingSpec {
  key: string;
  label: string;
  /** 0..1+ ; anything over 1 is drawn as a full ring. */
  fraction: number;
  color: string;
}

const RADII = [93, 77, 61, 45];
const STROKE = 11;

/** Four concentric rings, outermost first. The centre is whatever the caller passes, so it can show a number or a state. */
export function ActivityRings({ rings, label, children, className }: { rings: RingSpec[]; label: string; children?: ReactNode; className?: string }) {
  return (
    <div className={cn("relative mx-auto aspect-square w-full max-w-[19rem]", className)} role="img" aria-label={label}>
      <svg viewBox="0 0 200 200" className="size-full">
        {rings.slice(0, 4).map((r, i) => {
          const f = Math.max(0, Math.min(1, r.fraction));
          return (
            <g key={r.key} transform="rotate(-90 100 100)">
              <circle cx="100" cy="100" r={RADII[i]} fill="none" stroke="var(--surface-sunken)" strokeWidth={STROKE} />
              {f > 0.005 && (
                <circle
                  className="fx-ring"
                  style={{ "--d": 150 + i * 160 } as CSSProperties}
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
      <div className="absolute inset-0 flex items-center justify-center text-center">
        <div className="max-w-[44%]">{children}</div>
      </div>
    </div>
  );
}
