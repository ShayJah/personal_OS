import { cycleCents, trialCents } from "./catalog";
import type { Client, Creator, Piece, PieceKind, StageKey, StudioState } from "./types";

/**
 * Made-up businesses, people and numbers for the studio preview. No real client appears here: the
 * repo is public, and real client pages stay offline until Sheja says they go live.
 */

/** The address of the pitch client's portal: /portal/demo */
export const DEMO_TOKEN = "demo";

export const DEMO_CLIENTS: Client[] = [
  {
    id: "c_juniper",
    name: "Juniper Coffee Co.",
    trade: "Neighbourhood café, Pandosy",
    plan: "starter",
    status: "trial",
    token: DEMO_TOKEN,
    contactName: "Rosa",
    contactEmail: "rosa@example.com",
    color: "#2f4a3a",
    ink: "#f3ead8",
    results: [
      { label: "Reach this month", value: "18.4k", change: "+62%" },
      { label: "Profile visits", value: "1,210", change: "+38%" },
      { label: "Saves", value: "342", change: "+2.1×" },
    ],
    experiment: "Opening every video on the pour, not the latte art.",
  },
  {
    id: "c_northline",
    name: "Northline Climbing",
    trade: "Bouldering gym, downtown",
    plan: "lite",
    status: "active",
    token: "nl-7Kq2xWm9",
    contactName: "Dev",
    contactEmail: "dev@example.com",
    color: "#1f2b3a",
    ink: "#e9eef2",
    results: [
      { label: "Reach this month", value: "41.0k", change: "+24%" },
      { label: "Day-pass bookings", value: "96", change: "+17%" },
      { label: "Follows", value: "412", change: "+31%" },
    ],
    experiment: "First-timer stories instead of strong climbers.",
  },
  {
    id: "c_pedal",
    name: "Okanagan Pedal Co.",
    trade: "Bike shop and rentals",
    plan: "core",
    status: "active",
    token: "op-3Rf8tLc1",
    contactName: "Sam",
    contactEmail: "sam@example.com",
    color: "#7a3b1f",
    ink: "#f6e7d6",
    results: [
      { label: "Reach this month", value: "63.7k", change: "+9%" },
      { label: "Rental enquiries", value: "58", change: "+22%" },
      { label: "Link taps", value: "804", change: "+14%" },
    ],
    experiment: "Posting at 7 AM before the ride, not at noon.",
  },
];

export const DEMO_CREATORS: Creator[] = [
  { id: "k_maya", name: "Maya", pods: 1 },
  { id: "k_theo", name: "Theo", pods: 1.5 },
];

type Seed = [id: string, client: string, kind: PieceKind, title: string, stage: StageKey, creator: string, day: number, hour: number, sample?: number];

// day = days from today, hour = local hour it posts (Kelowna time is close enough for a preview).
const PIECES: Seed[] = [
  ["j1", "c_juniper", "video", "The 6 AM pour nobody sees", "client", "k_maya", 1, 7, 0],
  ["j2", "c_juniper", "carousel", "4 beans, 4 tastes: which one are you?", "client", "k_maya", 2, 12, 1],
  ["j3", "c_juniper", "video", "Rosa's 30-second oat milk test", "edit", "k_maya", 4, 8],
  ["j4", "c_juniper", "carousel", "What $5 gets you on Pandosy", "script", "k_maya", 8, 12],
  ["j5", "c_juniper", "video", "Regulars, ranked by order", "scheduled", "k_maya", 0, 17, 2],
  ["j6", "c_juniper", "video", "Day one at Juniper", "posted", "k_maya", -3, 8, 2],
  ["j7", "c_juniper", "carousel", "The menu, redrawn", "posted", "k_maya", -5, 12],

  ["n1", "c_northline", "video", "First time on the wall: Ana, 41", "review", "k_theo", 1, 18],
  ["n2", "c_northline", "carousel", "5 grades, explained like you're new", "qa", "k_theo", 2, 12],
  ["n3", "c_northline", "video", "Setting night, sped up", "shoot", "k_theo", 3, 19],
  ["n4", "c_northline", "carousel", "What to wear for your first session", "script", "k_theo", 5, 12],
  ["n5", "c_northline", "video", "The fall that taught me to climb", "scheduled", "k_theo", 0, 19],
  ["n6", "c_northline", "video", "Why we pad the floor this thick", "posted", "k_theo", -2, 18],

  ["o1", "c_pedal", "video", "Rent at 9, on the KVR by 10", "client", "k_theo", -1, 7],
  ["o2", "c_pedal", "video", "Winter tune-up in 60 seconds", "edit", "k_theo", 1, 7],
  ["o3", "c_pedal", "carousel", "3 rides under an hour from the shop", "edit", "k_maya", 2, 7],
  ["o4", "c_pedal", "carousel", "Tire pressure, settled", "qa", "k_maya", 3, 7],
  ["o5", "c_pedal", "video", "The bike that came back from Myra Canyon", "shoot", "k_theo", 4, 7],
  ["o6", "c_pedal", "video", "Fat bikes on snow: yes, really", "script", "k_maya", 6, 7],
  ["o7", "c_pedal", "carousel", "Our mechanics' one rule", "scheduled", "k_maya", 1, 12],
  ["o8", "c_pedal", "video", "A rental, start to finish", "posted", "k_theo", -1, 7],
];

const DAY = 86_400_000;

/** Local hour on a day offset, as an ISO time. Kelowna is UTC-8 in winter. */
function at(now: Date, day: number, hour: number) {
  const d = new Date(now);
  d.setUTCHours(hour + 8, 0, 0, 0);
  return new Date(d.getTime() + day * DAY).toISOString();
}

export function seedDemo(now: Date): StudioState {
  const iso = now.toISOString();
  const pieces: Piece[] = PIECES.map(([id, clientId, kind, title, stage, creatorId, day, hour, sample]) => ({
    id,
    clientId,
    kind,
    title,
    stage,
    creatorId,
    postAt: at(now, day, hour),
    platforms: kind === "video" ? ["instagram", "tiktok"] : ["instagram"],
    sample,
    source: "plan",
    // Pieces waiting on the client went to them a few hours ago; one has run past its 48 hours.
    sentToClientAt: stage === "client" ? new Date(now.getTime() - (id === "o1" ? 52 : 5) * 3_600_000).toISOString() : undefined,
    history: [{ at: iso, text: "Planned in the weekly kickoff" }],
  }));

  return {
    version: 1,
    seededAt: iso,
    clients: DEMO_CLIENTS,
    creators: DEMO_CREATORS,
    pieces,
    uploads: [
      {
        id: "u_seed1",
        clientId: "c_northline",
        fileName: "kids-club-saturday.mov",
        sizeBytes: 182_000_000,
        note: "Kids club from Saturday, could be a fun one",
        at: new Date(now.getTime() - 3 * 3_600_000).toISOString(),
        status: "new",
      },
    ],
    invoices: [
      { id: "i_j_trial", clientId: "c_juniper", label: "2-week trial, Local Starter", amountCents: trialCents("starter"), dueAt: at(now, 1, 12), status: "due", kind: "trial" },
      { id: "i_n_1", clientId: "c_northline", label: "Lite, 4 weeks", amountCents: cycleCents("lite"), dueAt: at(now, -18, 12), status: "paid", kind: "plan" },
      { id: "i_n_2", clientId: "c_northline", label: "Lite, 4 weeks", amountCents: cycleCents("lite"), dueAt: at(now, 10, 12), status: "due", kind: "plan" },
      { id: "i_o_1", clientId: "c_pedal", label: "Core, 4 weeks", amountCents: cycleCents("core"), dueAt: at(now, -26, 12), status: "paid", kind: "plan" },
      { id: "i_o_2", clientId: "c_pedal", label: "Core, 4 weeks", amountCents: cycleCents("core"), dueAt: at(now, -2, 12), status: "late", kind: "plan" },
    ],
    events: [
      {
        id: "e_seed1",
        at: new Date(now.getTime() - 5 * 3_600_000).toISOString(),
        audience: "client",
        clientId: "c_juniper",
        pieceId: "j1",
        title: "2 new pieces are ready for you",
        body: "Approve them or ask for changes within 48 hours.",
        read: false,
      },
      {
        id: "e_seed2",
        at: new Date(now.getTime() - 3 * DAY).toISOString(),
        audience: "client",
        clientId: "c_juniper",
        pieceId: "j6",
        title: "Your video is live",
        body: "“Day one at Juniper” just posted.",
        read: true,
      },
      {
        id: "e_seed3",
        at: new Date(now.getTime() - 3 * 3_600_000).toISOString(),
        audience: "team",
        clientId: "c_northline",
        title: "Northline Climbing sent a clip",
        body: "kids-club-saturday.mov: “Kids club from Saturday, could be a fun one”",
        read: false,
      },
      {
        id: "e_seed4",
        at: new Date(now.getTime() - 4 * 3_600_000).toISOString(),
        audience: "team",
        clientId: "c_northline",
        pieceId: "n1",
        title: "Northline Climbing: “First time on the wall: Ana, 41” needs your yes",
        body: "It's through QA. Check it before it goes to the client.",
        read: false,
      },
      {
        id: "e_seed5",
        at: new Date(now.getTime() - 2 * DAY).toISOString(),
        audience: "team",
        clientId: "c_pedal",
        title: "Okanagan Pedal Co.'s invoice is overdue",
        body: "Core, 4 weeks was due 2 days ago.",
        read: false,
      },
    ],
  };
}

export const clientByToken = (token: string) => DEMO_CLIENTS.find((c) => c.token === token) ?? null;
