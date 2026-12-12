import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * What a page looks like while it loads: the header, the row of counts, the view tabs and a body.
 * Shapes match the real page so nothing jumps when it arrives.
 */
export function PageSkeleton({
  stats = 4,
  tabs = 0,
  body = "cards",
  narrow = false,
}: {
  stats?: number;
  tabs?: number;
  body?: "cards" | "list" | "columns";
  narrow?: boolean;
}) {
  return (
    <div className={cn("mx-auto w-full", narrow ? "max-w-3xl" : "max-w-6xl")} aria-busy="true" aria-label="Loading">
      <Skeleton className="h-3 w-36" />
      <Skeleton className="mt-3 h-12 w-64 max-w-full sm:h-14" />
      <Skeleton className="mt-3 h-4 w-[28rem] max-w-full" />
      {stats > 0 && (
        <div className={cn("mt-6 grid gap-3", stats >= 4 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2 sm:grid-cols-3")}>
          {Array.from({ length: stats }, (_, i) => (
            <Skeleton key={i} className="h-[5.25rem] w-full rounded-2xl" />
          ))}
        </div>
      )}
      {tabs > 0 && (
        <div className="mt-7 flex gap-2">
          {Array.from({ length: tabs }, (_, i) => (
            <Skeleton key={i} className="h-10 w-24 rounded-full" />
          ))}
        </div>
      )}
      <div className="mt-5">
        {body === "list" && (
          <div className="space-y-2">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-14 w-full rounded-2xl" />
            ))}
          </div>
        )}
        {body === "columns" && (
          <div className="grid gap-3 lg:grid-cols-3">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-80 w-full rounded-2xl" />
            ))}
          </div>
        )}
        {body === "cards" && (
          <div className="grid gap-3 sm:grid-cols-2">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-48 w-full rounded-3xl" />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
