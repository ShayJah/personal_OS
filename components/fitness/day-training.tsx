import { cn } from "@/lib/utils";
import { SESSION_STYLE, formatPace, formatSleep } from "@/lib/fitness-types";
import type { DayTraining } from "@/lib/training";

/** Sleep for the night plus gym and run chips, shown at the top of a calendar day. */
export function DayTrainingChips({ t }: { t: DayTraining | undefined }) {
  if (!t || (t.gym.length === 0 && !t.run)) return null;
  return (
    <div className="space-y-1">
      {t.gym.map((g, k) => (
        <p key={k} className={cn("flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs", SESSION_STYLE.gym.soft)}>
          <span className={cn("size-2 shrink-0 rounded-full", SESSION_STYLE.gym.dot)} />
          <span className="min-w-0 truncate font-medium">{g.title}</span>
          <span className="ml-auto shrink-0 font-mono text-muted">{g.durationMin} min</span>
        </p>
      ))}
      {t.run && (
        <p className={cn("flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs", SESSION_STYLE.run.soft)}>
          <span className={cn("size-2 shrink-0 rounded-full", SESSION_STYLE.run.dot)} />
          <span className="font-medium">Run {t.run.km.toFixed(1)} km</span>
          {t.run.durationMin > 0 && <span className="ml-auto shrink-0 font-mono text-muted">{formatPace(t.run.durationMin / t.run.km)} /km</span>}
        </p>
      )}
    </div>
  );
}

export function DaySleep({ t }: { t: DayTraining | undefined }) {
  if (t?.sleepMin == null) return null;
  return (
    <span className="font-mono text-[11px] text-muted" title="Sleep that night">
      {formatSleep(t.sleepMin)}
    </span>
  );
}
