/**
 * The cobuu content studio: one pipeline the team runs, and a portal where each client sees their
 * own pieces, approves them and sends clips to be edited. Every card moves once, on the team side,
 * and the portal reads from the same card, so nobody types a status twice.
 */

export type StageKey = "script" | "shoot" | "edit" | "qa" | "review" | "client" | "scheduled" | "posted";

export type PieceKind = "video" | "carousel";

export type PlanKey = "starter" | "lite" | "core" | "plus";

export type Audience = "team" | "creator" | "client";

export interface Creator {
  id: string;
  name: string;
  /** Pods this creator carries a week. One pod = 2 videos + 2 carousels. */
  pods: number;
}

export interface Client {
  id: string;
  name: string;
  /** What the client calls their business in one line, shown under the name. */
  trade: string;
  plan: PlanKey;
  status: "trial" | "active" | "paused";
  /** The private part of their portal address. Each client sees only the portal behind their own token. */
  token: string;
  contactName: string;
  contactEmail: string;
  /** Brand colour used for their thumbnails and their portal accent. */
  color: string;
  ink: string;
  /** The three numbers on their results card, with the one change being tried this month. */
  results: { label: string; value: string; change: string }[];
  experiment: string;
}

export interface HistoryEntry {
  at: string;
  text: string;
}

export interface Piece {
  id: string;
  clientId: string;
  kind: PieceKind;
  /** The hook, as the client would read it. */
  title: string;
  stage: StageKey;
  creatorId: string;
  /** When it posts, ISO. */
  postAt: string;
  platforms: string[];
  /** Which sample clip plays in the demo portal. */
  sample?: number;
  /** Set while the client has asked for changes and the team is on them. */
  changes?: string;
  /** When the piece reached the client for approval, ISO. The client has 48 hours to answer. */
  sentToClientAt?: string;
  /** "upload" when it started from a clip the client sent. */
  source: "plan" | "upload";
  history: HistoryEntry[];
}

export interface Upload {
  id: string;
  clientId: string;
  fileName: string;
  sizeBytes: number;
  note: string;
  at: string;
  status: "new" | "queued";
  /** The piece the clip became, once the team queued it. */
  pieceId?: string;
}

export interface Invoice {
  id: string;
  clientId: string;
  label: string;
  amountCents: number;
  dueAt: string;
  /** "pending" means the client paid and the money is waiting on Stripe's confirmation. */
  status: "due" | "late" | "pending" | "paid";
  kind: "trial" | "plan" | "extra";
}

export interface StudioEvent {
  id: string;
  at: string;
  audience: Audience;
  /** Client events belong to one client; team and creator events may name one. */
  clientId?: string;
  creatorId?: string;
  title: string;
  body?: string;
  /** Where a tap goes: a piece, the uploads queue or the money view. */
  pieceId?: string;
  read: boolean;
}

export interface StudioState {
  version: 1;
  seededAt: string;
  clients: Client[];
  creators: Creator[];
  pieces: Piece[];
  uploads: Upload[];
  invoices: Invoice[];
  events: StudioEvent[];
}

export type StudioAction =
  | { type: "advance"; pieceId: string; at: string }
  | { type: "move"; pieceId: string; stage: StageKey; at: string }
  | { type: "assign"; pieceId: string; creatorId: string; at: string }
  | { type: "approve"; pieceId: string; at: string }
  | { type: "requestChanges"; pieceId: string; note: string; at: string }
  | {
      type: "upload";
      clientId: string;
      id: string;
      fileName: string;
      sizeBytes: number;
      note: string;
      at: string;
    }
  | { type: "queueUpload"; uploadId: string; creatorId: string; at: string }
  | { type: "invoicePaid"; invoiceId: string; confirmed: boolean; at: string }
  | { type: "markRead"; audience: Audience; clientId?: string }
  | { type: "replace"; state: StudioState };
