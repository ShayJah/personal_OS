/**
 * The map of the app. One list feeds every way of getting around: the sidebar, the phone bar,
 * the More sheet, the trail at the top of each page and the map on Home.
 * Each page has one job, written as its blurb, so you always know where to go for what.
 */
export type NavIcon =
  | "home" | "today" | "agents" | "tasks" | "projects" | "businesses" | "outreach" | "media" | "studio"
  | "calendar" | "fitness" | "goals" | "study" | "capture" | "reports" | "share" | "settings";

export interface NavItem {
  href: string;
  label: string;
  icon: NavIcon;
  /** The page's one job, in a few words. Shown on Home and in the trail. */
  blurb: string;
}

export interface NavGroup {
  label: string;
  /** What the group is for, shown above it on Home. */
  hint: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Start",
    hint: "Where every day begins",
    items: [
      { href: "/dashboard", label: "Home", icon: "home", blurb: "Everything at a glance, and the way to the rest" },
      { href: "/today", label: "Today", icon: "today", blurb: "Top three, what's due, schedule and habits" },
    ],
  },
  {
    label: "Work",
    hint: "Clients, projects and the pipeline",
    items: [
      { href: "/tasks", label: "Tasks", icon: "tasks", blurb: "Every open task, sorted and grouped" },
      { href: "/projects", label: "Projects", icon: "projects", blurb: "Each project and how far along it is" },
      { href: "/businesses", label: "Businesses", icon: "businesses", blurb: "Clients, contacts and the CRM" },
      { href: "/outreach", label: "Outreach", icon: "outreach", blurb: "Drafts to approve and follow-ups due" },
      { href: "/media", label: "Media", icon: "media", blurb: "Content ideas, captions and the week plan" },
      { href: "/studio", label: "Studio", icon: "studio", blurb: "Client videos from script to posted, and their portals" },
    ],
  },
  {
    label: "Life",
    hint: "Time, body and growth",
    items: [
      { href: "/calendar", label: "Calendar", icon: "calendar", blurb: "Your week, events and sessions" },
      { href: "/fitness", label: "Fitness", icon: "fitness", blurb: "Sleep, recovery, training and weight" },
      { href: "/goals", label: "Goals", icon: "goals", blurb: "Long-range goals and their pace" },
      { href: "/study", label: "Study", icon: "study", blurb: "Courses, practice and exam prep" },
    ],
  },
  {
    label: "Team",
    hint: "The agents working for you",
    items: [{ href: "/agents", label: "Agents", icon: "agents", blurb: "Who's on what, approvals and hand-offs" }],
  },
  {
    label: "Tools",
    hint: "Quick utilities",
    items: [
      { href: "/capture", label: "Capture", icon: "capture", blurb: "Notes, voice and photos in one place" },
      { href: "/reports", label: "Reports", icon: "reports", blurb: "Weekly and monthly summaries" },
      { href: "/share-links", label: "Share", icon: "share", blurb: "Links you've shared and who can see them" },
    ],
  },
];

export const ALL_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

const item = (href: string) => {
  const found = ALL_ITEMS.find((i) => i.href === href);
  if (!found) throw new Error(`No nav item for ${href}`);
  return found;
};

/** The four tabs on the phone's bottom bar. Everything else sits in More. */
export const TAB_ITEMS: NavItem[] = ["/dashboard", "/today", "/tasks", "/agents"].map(item);

export const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** Where a path sits on the map: its group and page, or null for pages off the map (settings, sign-in). */
export function locate(pathname: string): { group: NavGroup; item: NavItem } | null {
  for (const group of NAV_GROUPS) {
    const found = group.items.find((i) => isActive(pathname, i.href));
    if (found) return { group, item: found };
  }
  return null;
}
