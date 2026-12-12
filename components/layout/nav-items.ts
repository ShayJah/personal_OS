/** One list for every navigation surface (sidebar, bottom bar, More sheet), grouped so the app reads as a few areas, not fourteen tabs. */
export type NavIcon =
  | "today" | "agents" | "tasks" | "projects" | "businesses" | "outreach" | "media"
  | "calendar" | "fitness" | "goals" | "study" | "capture" | "reports" | "share" | "settings";

export interface NavItem {
  href: string;
  label: string;
  icon: NavIcon;
}

export interface NavGroup {
  label: string | null;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: null,
    items: [
      { href: "/dashboard", label: "Today", icon: "today" },
      { href: "/agents", label: "Agents", icon: "agents" },
    ],
  },
  {
    label: "Work",
    items: [
      { href: "/tasks", label: "Tasks", icon: "tasks" },
      { href: "/projects", label: "Projects", icon: "projects" },
      { href: "/businesses", label: "Businesses", icon: "businesses" },
      { href: "/outreach", label: "Outreach", icon: "outreach" },
      { href: "/media", label: "Media", icon: "media" },
    ],
  },
  {
    label: "Life",
    items: [
      { href: "/calendar", label: "Calendar", icon: "calendar" },
      { href: "/fitness", label: "Fitness", icon: "fitness" },
      { href: "/goals", label: "Goals", icon: "goals" },
      { href: "/study", label: "Study", icon: "study" },
    ],
  },
  {
    label: "Tools",
    items: [
      { href: "/capture", label: "Capture", icon: "capture" },
      { href: "/reports", label: "Reports", icon: "reports" },
      { href: "/share-links", label: "Share", icon: "share" },
    ],
  },
];

/** The four tabs on the phone's bottom bar. Everything else sits in More. */
export const TAB_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Today", icon: "today" },
  { href: "/tasks", label: "Tasks", icon: "tasks" },
  { href: "/agents", label: "Agents", icon: "agents" },
  { href: "/calendar", label: "Calendar", icon: "calendar" },
];

export const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);
