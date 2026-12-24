import { cn } from "@/lib/utils";
import { platformByKey, type PlatformKey } from "@/lib/media/platforms";

/** A small lettered badge per platform, so the page needs no brand logos. */
export function PlatformMark({ platform, dim = false, className }: { platform: PlatformKey; dim?: boolean; className?: string }) {
  const p = platformByKey(platform);
  return (
    <span
      title={p.name}
      className={cn(
        "inline-grid size-6 shrink-0 place-items-center rounded-md font-mono text-[9px] font-bold tracking-tight text-white transition",
        dim && "opacity-35 grayscale",
        className
      )}
      style={{ background: p.color }}
    >
      {p.mark}
    </span>
  );
}
