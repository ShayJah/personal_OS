import type { AgentKey } from "@/lib/my-agents/roster";

/**
 * Each agent drawn the way its own app icon looks: a filled tile with a white mark, not a tinted banner.
 * Claude: white starburst on orange. Instinct: white bolt on dark green. Muse: white M on violet to pink.
 * Gemini: a blue to pink sparkle on white.
 * Drawn on a 24-unit grid so it can sit inside another SVG (the team orbit) or on its own.
 */
const RAYS = Array.from({ length: 12 }, (_, i) => {
  const a = (i * Math.PI) / 6;
  const r = i % 2 === 0 ? 7.4 : 5.6;
  const x = (n: number) => (12 + Math.cos(a) * n).toFixed(2);
  const y = (n: number) => (12 + Math.sin(a) * n).toFixed(2);
  return `M${x(1.6)} ${y(1.6)}L${x(r)} ${y(r)}`;
}).join("");

export function AgentLogoParts({ agent, shape = "square" }: { agent: AgentKey | null; shape?: "square" | "circle" }) {
  const tile = (fill: string, stroke?: string) =>
    shape === "circle" ? (
      <circle cx="12" cy="12" r="12" fill={fill} stroke={stroke} strokeWidth={stroke ? 0.8 : 0} />
    ) : (
      <rect x="0" y="0" width="24" height="24" rx="6.5" fill={fill} stroke={stroke} strokeWidth={stroke ? 0.8 : 0} />
    );

  switch (agent) {
    case "claude":
      return (
        <>
          {tile("#D97757")}
          <path d={RAYS} stroke="#fff" strokeWidth="2.1" strokeLinecap="round" fill="none" />
        </>
      );
    case "instinct":
      return (
        <>
          {tile("#1E4D3B")}
          <path d="M13.4 3.6 6.6 13.3h4.7l-1 7.1 7.1-10h-4.8l.8-6.8Z" fill="#fff" strokeLinejoin="round" />
        </>
      );
    case "muse":
      return (
        <>
          <defs>
            <linearGradient id="ag-logo-muse" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#7B5CF5" />
              <stop offset="1" stopColor="#E3549B" />
            </linearGradient>
          </defs>
          {tile("url(#ag-logo-muse)")}
          <path d="M6.2 17.4V6.8h1.9l3.9 6.1 3.9-6.1h1.9v10.6h-2.3v-6.6l-3.5 5.3-3.5-5.3v6.6Z" fill="#fff" />
        </>
      );
    case "gemini":
      return (
        <>
          <defs>
            <linearGradient id="ag-logo-gemini" x1="5" y1="5" x2="19" y2="19" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#3F8CF0" />
              <stop offset="0.55" stopColor="#8C6CDB" />
              <stop offset="1" stopColor="#E0628C" />
            </linearGradient>
          </defs>
          {tile("#fff", "rgba(33,24,16,0.12)")}
          <path d="M12 3.8c.7 4.3 3.9 7.5 8.2 8.2-4.3.7-7.5 3.9-8.2 8.2-.7-4.3-3.9-7.5-8.2-8.2 4.3-.7 7.5-3.9 8.2-8.2Z" fill="url(#ag-logo-gemini)" />
        </>
      );
    default:
      return (
        <>
          {tile("var(--surface-sunken)")}
          <circle cx="12" cy="12" r="3.5" fill="var(--muted)" />
        </>
      );
  }
}

/** The agent's logo as a tile. Size it with className (size-5, size-11 and so on). */
export function AgentLogo({ agent, className, shape = "square", title }: { agent: AgentKey | null; className?: string; shape?: "square" | "circle"; title?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <AgentLogoParts agent={agent} shape={shape} />
    </svg>
  );
}
