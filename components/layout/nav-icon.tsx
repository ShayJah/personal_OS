import type { NavIcon as IconKey } from "./nav-items";
import { cn } from "@/lib/utils";

/** Line icons on a 24 grid, drawn in the current text colour. */
const PATHS: Record<IconKey, React.ReactNode> = {
  home: <path d="M3.5 11 12 4l8.5 7M6 9.5v10h12v-10M10 19.5v-5h4v5" />,
  today: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
    </>
  ),
  agents: (
    <>
      <circle cx="12" cy="12" r="2.5" />
      <circle cx="12" cy="12" r="8.5" strokeDasharray="2 3" />
      <circle cx="5.5" cy="6.5" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="18.5" cy="17.5" r="1.6" fill="currentColor" stroke="none" />
    </>
  ),
  tasks: <path d="M4 6.5 6 8.5l3.5-4M4 15.5l2 2 3.5-4M13 7h7M13 16h7" />,
  projects: <path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z" />,
  businesses: <path d="M4 20.5V8l8-4.5L20 8v12.5M9 20.5v-6h6v6M3 20.5h18" />,
  outreach: <path d="M3.5 6.5h17v11h-17ZM3.5 6.5l8.5 7 8.5-7" />,
  media: <path d="M3.5 5.5h17v13h-17ZM10 9.5v5l4.5-2.5Z" />,
  studio: <path d="M3.5 4.5h17v15h-17ZM9.17 4.5v15M14.83 4.5v15M5.5 8h1.7M11 8h2M11 11h2M16.8 8h1.7" />,
  calendar: <path d="M4 6.5h16v13.5H4ZM4 10.5h16M8.5 3.5v4M15.5 3.5v4" />,
  fitness: <path d="M3 12h3.5l2-5 3.5 10 2.5-6.5 1.5 1.5H21" />,
  goals: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  study: <path d="M2.5 9 12 4.5 21.5 9 12 13.5ZM6.5 11v4.5c0 1.5 2.5 3 5.5 3s5.5-1.5 5.5-3V11" />,
  capture: <path d="M12 5v14M5 12h14" />,
  reports: <path d="M5 20V12M10 20V5M15 20v-9M20 20v-5M3.5 20.5h17" />,
  share: (
    <>
      <circle cx="6.5" cy="12" r="2.5" />
      <circle cx="17.5" cy="6" r="2.5" />
      <circle cx="17.5" cy="18" r="2.5" />
      <path d="m8.7 10.8 6.6-3.6M8.7 13.2l6.6 3.6" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
    </>
  ),
};

export function NavIcon({ icon, className }: { icon: IconKey; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("size-5 shrink-0", className)}
    >
      {PATHS[icon]}
    </svg>
  );
}
