import type { CSSProperties } from "react";
import type { AgentLoad } from "@/lib/my-agents/board";
import type { AgentProfile } from "@/lib/my-agents/roster";
import { AgentGlyphPaths } from "./agent-glyph";

const C = 200;
const RING = 138;
/** Degrees from the +x axis (y points down), so the four agents sit at the corners of the orbit. */
const ANGLES = [-130, -50, 50, 130];

export interface OrbitAgent {
  profile: AgentProfile;
  load: AgentLoad;
}

function statusOf(l: AgentLoad) {
  if (l.needsYou > 0) return "needs you";
  if (l.running > 0) return "working";
  if (l.open > 0) return `${l.open} queued`;
  return "idle";
}

/**
 * The team as a small solar system: you in the middle, each agent on the orbit.
 * A line flows out to every agent that is working, and back in from every agent waiting on you.
 * Pure SVG and CSS, so it renders on the server; all motion stops for reduced-motion users.
 */
export function TeamOrbit({ agents, className }: { agents: OrbitAgent[]; className?: string }) {
  const summary = agents.map((a) => `${a.profile.name}: ${statusOf(a.load)}`).join(", ");
  return (
    <svg viewBox="0 0 400 400" role="img" aria-label={`Agent team. ${summary}.`} className={className}>
      <defs>
        <radialGradient id="ag-core-glow">
          <stop offset="0%" stopColor="var(--caramel)" stopOpacity="0.55" />
          <stop offset="100%" stopColor="var(--caramel)" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Orbits: slow counter-rotating rings with a few satellites, so the panel feels alive at rest. */}
      <g className="ag-spin" style={{ "--ag-spin": "80s" } as CSSProperties}>
        <circle cx={C} cy={C} r={186} fill="none" stroke="var(--oat-on-night)" strokeOpacity="0.08" strokeDasharray="1 7" strokeLinecap="round" />
        <circle cx={C + 186} cy={C} r={2} fill="var(--oat-on-night)" fillOpacity="0.35" />
        <circle cx={C - 131} cy={C + 131} r={1.5} fill="var(--caramel)" fillOpacity="0.6" />
      </g>
      <g className="ag-spin ag-spin-reverse" style={{ "--ag-spin": "120s" } as CSSProperties}>
        <circle cx={C} cy={C} r={RING} fill="none" stroke="var(--oat-on-night)" strokeOpacity="0.12" strokeDasharray="2 6" />
        <circle cx={C} cy={C - RING} r={2} fill="var(--oat-on-night)" fillOpacity="0.4" />
      </g>
      <g className="ag-spin" style={{ "--ag-spin": "50s" } as CSSProperties}>
        <circle cx={C} cy={C} r={78} fill="none" stroke="var(--oat-on-night)" strokeOpacity="0.1" strokeDasharray="4 8" />
        <circle cx={C + 55} cy={C - 55} r={1.8} fill="var(--caramel)" />
      </g>

      {/* Links from you to each agent. */}
      {agents.map((a, i) => {
        const rad = (ANGLES[i % ANGLES.length] * Math.PI) / 180;
        const x = C + RING * Math.cos(rad);
        const y = C + RING * Math.sin(rad);
        const color = a.profile.bright;
        return (
          <g key={`link-${a.profile.key}`}>
            <line x1={C} y1={C} x2={x} y2={y} stroke={color} strokeOpacity="0.22" strokeWidth="1" />
            {a.load.running > 0 && (
              <line x1={C} y1={C} x2={x} y2={y} stroke={color} strokeWidth="2" strokeLinecap="round" className="ag-flow" />
            )}
            {a.load.needsYou > 0 && (
              <line x1={x} y1={y} x2={C} y2={C} stroke="var(--caramel)" strokeWidth="2" strokeLinecap="round" className="ag-flow" style={{ animationDelay: "-0.6s" }} />
            )}
          </g>
        );
      })}

      {/* You. */}
      <circle cx={C} cy={C} r={58} fill="url(#ag-core-glow)" className="ag-breathe" />
      <circle cx={C} cy={C} r={30} fill="var(--oat-on-night)" />
      <g transform={`translate(${C - 16} ${C - 16}) scale(0.32)`}>
        <path fill="var(--night)" d="M50 2L98 50L50 98L2 50ZM50 11L11 50L50 89L89 50ZM50 19L81 50L50 81L19 50ZM50 28L28 50L50 72L72 50Z" />
        <path fill="var(--caramel)" d="M50 36L64 50L50 64L36 50Z" />
      </g>
      <text x={C} y={C + 48} textAnchor="middle" className="ag-orbit-label" fill="var(--oat-on-night)" fillOpacity="0.6">
        You
      </text>

      {/* Agents. */}
      {agents.map((a, i) => {
        const rad = (ANGLES[i % ANGLES.length] * Math.PI) / 180;
        const x = C + RING * Math.cos(rad);
        const y = C + RING * Math.sin(rad);
        const color = a.profile.bright;
        const total = a.load.open + a.load.running + a.load.needsYou + a.load.done;
        const doneShare = total ? a.load.done / total : 0;
        const above = y < C;
        const active = a.load.running > 0 || a.load.needsYou > 0;
        return (
          <g key={a.profile.key} className="ag-node" style={{ "--d": 200 + i * 140 } as CSSProperties}>
            {active && <circle cx={x} cy={y} r={27} fill={a.load.needsYou > 0 ? "var(--caramel)" : color} className="ag-halo" />}
            <circle cx={x} cy={y} r={35} fill="none" stroke={color} strokeOpacity="0.16" strokeWidth="3" />
            {doneShare > 0 && (
              <circle
                cx={x}
                cy={y}
                r={35}
                fill="none"
                stroke={color}
                strokeWidth="3"
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray={`${doneShare} 1`}
                transform={`rotate(-90 ${x} ${y})`}
                className="fx-ring"
                style={{ "--d": 500 + i * 140 } as CSSProperties}
              />
            )}
            <circle cx={x} cy={y} r={27} fill="#2b211b" stroke={color} strokeWidth="1.5" />
            <svg x={x - 13} y={y - 13} width={26} height={26} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.6} color={color}>
              <AgentGlyphPaths agent={a.profile.key} />
            </svg>
            <text x={x} y={above ? y - 56 : y + 58} textAnchor="middle" className="ag-orbit-name" fill="var(--oat-on-night)">
              {a.profile.name}
            </text>
            <text x={x} y={above ? y - 42 : y + 72} textAnchor="middle" className="ag-orbit-label" fill={a.load.needsYou > 0 ? "var(--accent-bright)" : color}>
              {statusOf(a.load)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
