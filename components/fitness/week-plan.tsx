import Link from "next/link";
import { cn } from "@/lib/utils";
import { SESSION_STYLE, type SessionKind } from "@/lib/fitness-types";
import type { PlanDay } from "@/lib/fitness-plan";
import { planSessionAction } from "@/app/(app)/fitness/actions";
import { PlanButton } from "./plan-button";

const dayName = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" });
const dayNum = new Intl.DateTimeFormat("en-US", { day: "numeric", timeZone: "UTC" });

function Dot({ kind }: { kind: SessionKind }) {
  return <span className={cn("size-2.5 shrink-0 rounded-full", SESSION_STYLE[kind].dot)} />;
}

/** Compact Monday-to-Sunday strip. Each day is one tap into the calendar. */
export function WeekStrip({ plan }: { plan: PlanDay[] }) {
  return (
    <Link href="/calendar" className="block rounded-2xl outline-offset-4" aria-label="This week's training. Open the calendar">
      <ul className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {plan.map((d, i) => {
          const gym = d.done.some((x) => x.kind === "gym");
          const run = d.done.some((x) => x.kind === "run");
          const planned = d.planned.length > 0;
          return (
            <li key={d.date} className="flex flex-col items-center gap-1.5">
              <span className={cn("font-mono text-[10px] uppercase", d.isToday ? "font-semibold text-foreground" : "text-muted-soft")}>{dayName.format(new Date(`${d.date}T00:00:00Z`)).slice(0, 1)}</span>
              <span
                style={{ "--d": 300 + i * 60 } as React.CSSProperties}
                className={cn(
                  "fx-pop grid aspect-square w-full max-w-11 place-items-center rounded-full text-[11px] font-medium",
                  gym && run ? "bg-[linear-gradient(135deg,var(--success)_50%,var(--caramel)_50%)] text-surface" : gym ? "bg-success text-surface" : run ? "bg-caramel text-surface" : planned ? "border-2 border-dashed border-border-strong text-muted" : "bg-surface-sunken text-muted-soft",
                  d.isToday && "ring-2 ring-foreground ring-offset-2 ring-offset-surface"
                )}
              >
                {dayNum.format(new Date(`${d.date}T00:00:00Z`))}
              </span>
            </li>
          );
        })}
      </ul>
    </Link>
  );
}

function timeLabel(iso: string, tz: string) {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz });
}
function startLabel(date: string, startMin: number, tz: string) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCMinutes(startMin);
  return timeLabel(d.toISOString(), tz);
}

/** The week as a list: finished, on the calendar, or suggested from your own pattern with a one-tap add. */
export function WeekPlan({ plan, timezone, canPlan }: { plan: PlanDay[]; timezone: string; canPlan: boolean }) {
  return (
    <ul className="divide-y divide-border">
      {plan.map((d) => {
        const empty = d.done.length === 0 && d.planned.length === 0 && d.suggestions.length === 0;
        return (
          <li key={d.date} className={cn("grid grid-cols-[3.25rem_minmax(0,1fr)] gap-3 py-3", d.isPast && empty && "opacity-60")}>
            <div>
              <p className={cn("font-mono text-xs uppercase", d.isToday ? "font-semibold text-foreground" : "text-muted")}>{dayName.format(new Date(`${d.date}T00:00:00Z`))}</p>
              <p className="font-mono text-lg tabular-nums leading-tight">{dayNum.format(new Date(`${d.date}T00:00:00Z`))}</p>
            </div>
            <div className="min-w-0 space-y-2">
              {d.done.map((x) => (
                <p key={x.kind + x.label} className="flex items-center gap-2 text-[15px]">
                  <Dot kind={x.kind} />
                  <span className="truncate">{SESSION_STYLE[x.kind].label} · {x.label}</span>
                  <span className="ml-auto shrink-0 rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-success">Done</span>
                </p>
              ))}
              {d.planned.map((p) => (
                <p key={p.id} className="flex items-center gap-2 text-[15px]">
                  <Dot kind={p.kind} />
                  <span className="truncate">{p.title}</span>
                  <span className="ml-auto shrink-0 font-mono text-xs text-muted">{timeLabel(p.startAt, timezone)}</span>
                </p>
              ))}
              {d.suggestions.map((s) => (
                <form key={s.kind} action={planSessionAction} className="flex items-center gap-3">
                  <input type="hidden" name="kind" value={s.kind} />
                  <input type="hidden" name="label" value={s.label} />
                  <input type="hidden" name="date" value={d.date} />
                  <input type="hidden" name="startMin" value={s.startMin} />
                  <input type="hidden" name="durationMin" value={s.durationMin} />
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <span className={cn("size-2.5 shrink-0 rounded-full border-2 bg-transparent", s.kind === "gym" ? "border-success" : "border-caramel")} />
                    <div className="min-w-0">
                      <p className="truncate text-[15px] text-muted">{SESSION_STYLE[s.kind].label} · {s.label}</p>
                      <p className="truncate text-xs text-muted-soft">
                        Usual slot {startLabel(d.date, s.startMin, timezone)} · {s.durationMin} min{s.note ? ` · ${s.note}` : ""}
                      </p>
                    </div>
                  </div>
                  {canPlan && <PlanButton />}
                </form>
              ))}
              {empty && <p className="text-sm text-muted-soft">{d.isPast ? "Rest" : "Rest day"}</p>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function SessionLegend() {
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-soft">
      <span className="inline-flex items-center gap-1.5"><Dot kind="gym" />gym</span>
      <span className="inline-flex items-center gap-1.5"><Dot kind="run" />run</span>
      <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full border-2 border-dashed border-border-strong" />on your calendar</span>
    </p>
  );
}
