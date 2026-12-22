import { APPROVAL_HOURS, STAGES, STAGE_INDEX, monthlyCents, stageLabel } from "./catalog";
import type { Audience, Piece, StageKey, StudioAction, StudioEvent, StudioState } from "./types";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

let counter = 0;
const eventId = (at: string) => `e_${Date.parse(at).toString(36)}_${(counter++).toString(36)}`;

function event(at: string, e: Omit<StudioEvent, "id" | "at" | "read">): StudioEvent {
  return { id: eventId(at), at, read: false, ...e };
}

const kindWord = (p: Piece) => (p.kind === "video" ? "video" : "carousel");

/**
 * Who hears about a card arriving in a stage. This is the one place the notification rules live:
 * the client hears when something is theirs to approve or has posted; the creator hears when the
 * client asks for changes; you hear when a client answers.
 */
function arrivalEvents(state: StudioState, piece: Piece, stage: StageKey, at: string): StudioEvent[] {
  const client = state.clients.find((c) => c.id === piece.clientId);
  const name = client?.name ?? "A client";
  switch (stage) {
    case "client":
      return [
        event(at, {
          audience: "client",
          clientId: piece.clientId,
          pieceId: piece.id,
          title: `A new ${kindWord(piece)} is ready for you`,
          body: `“${piece.title}”. Approve it or ask for changes within ${APPROVAL_HOURS} hours.`,
        }),
      ];
    case "posted":
      return [
        event(at, {
          audience: "client",
          clientId: piece.clientId,
          pieceId: piece.id,
          title: `Your ${kindWord(piece)} is live`,
          body: `“${piece.title}” just posted.`,
        }),
      ];
    case "review":
      return [
        event(at, {
          audience: "team",
          clientId: piece.clientId,
          pieceId: piece.id,
          title: `${name}: “${piece.title}” needs your yes`,
          body: "It's through QA. Check it before it goes to the client.",
        }),
      ];
    default:
      return [];
  }
}

function setStage(state: StudioState, pieceId: string, stage: StageKey, at: string, by: string): StudioState {
  const piece = state.pieces.find((p) => p.id === pieceId);
  if (!piece || piece.stage === stage) return state;
  const moved: Piece = {
    ...piece,
    stage,
    // A card that moves on after changes were asked has had them made.
    changes: STAGE_INDEX[stage] >= STAGE_INDEX.client ? undefined : piece.changes,
    sentToClientAt: stage === "client" ? at : piece.sentToClientAt,
    history: [...piece.history, { at, text: `${by} moved it to ${stageLabel(stage)}` }],
  };
  return {
    ...state,
    pieces: state.pieces.map((p) => (p.id === pieceId ? moved : p)),
    events: [...arrivalEvents(state, moved, stage, at), ...state.events],
  };
}

export function reduce(state: StudioState, action: StudioAction): StudioState {
  switch (action.type) {
    case "advance": {
      const piece = state.pieces.find((p) => p.id === action.pieceId);
      if (!piece) return state;
      const i = STAGE_INDEX[piece.stage];
      // Only the client approves: the team can't push a card past the client's stage by advancing it.
      if (piece.stage === "client" || i >= STAGES.length - 1) return state;
      return setStage(state, piece.id, STAGES[i + 1].key, action.at, "The team");
    }
    case "move":
      return setStage(state, action.pieceId, action.stage, action.at, "The team");
    case "assign": {
      const creator = state.creators.find((c) => c.id === action.creatorId);
      if (!creator) return state;
      return {
        ...state,
        pieces: state.pieces.map((p) =>
          p.id === action.pieceId
            ? { ...p, creatorId: creator.id, history: [...p.history, { at: action.at, text: `Given to ${creator.name}` }] }
            : p,
        ),
      };
    }
    case "approve": {
      const piece = state.pieces.find((p) => p.id === action.pieceId);
      if (!piece || piece.stage !== "client") return state;
      const client = state.clients.find((c) => c.id === piece.clientId);
      const next = setStage(state, piece.id, "scheduled", action.at, client?.name ?? "The client");
      return {
        ...next,
        events: [
          event(action.at, {
            audience: "team",
            clientId: piece.clientId,
            pieceId: piece.id,
            title: `${client?.name ?? "A client"} approved “${piece.title}”`,
            body: "It's scheduled to post.",
          }),
          ...next.events,
        ],
      };
    }
    case "requestChanges": {
      const piece = state.pieces.find((p) => p.id === action.pieceId);
      const note = action.note.trim();
      if (!piece || piece.stage !== "client" || !note) return state;
      const client = state.clients.find((c) => c.id === piece.clientId);
      const who = client?.name ?? "The client";
      const changed: Piece = {
        ...piece,
        stage: "edit",
        changes: note,
        history: [...piece.history, { at: action.at, text: `${who} asked for changes: ${note}` }],
      };
      return {
        ...state,
        pieces: state.pieces.map((p) => (p.id === piece.id ? changed : p)),
        events: [
          event(action.at, {
            audience: "creator",
            creatorId: piece.creatorId,
            clientId: piece.clientId,
            pieceId: piece.id,
            title: `Changes on “${piece.title}”`,
            body: note,
          }),
          event(action.at, {
            audience: "team",
            clientId: piece.clientId,
            pieceId: piece.id,
            title: `${who} asked for changes`,
            body: `“${piece.title}”: ${note}`,
          }),
          ...state.events,
        ],
      };
    }
    case "upload": {
      const client = state.clients.find((c) => c.id === action.clientId);
      if (!client || !action.fileName.trim()) return state;
      const note = action.note.trim();
      return {
        ...state,
        uploads: [
          {
            id: action.id,
            clientId: client.id,
            fileName: action.fileName,
            sizeBytes: action.sizeBytes,
            note,
            at: action.at,
            status: "new",
          },
          ...state.uploads,
        ],
        events: [
          event(action.at, {
            audience: "team",
            clientId: client.id,
            title: `${client.name} sent a clip`,
            body: note ? `${action.fileName}: “${note}”` : action.fileName,
          }),
          event(action.at, {
            audience: "creator",
            clientId: client.id,
            title: `New clip from ${client.name}`,
            body: note || action.fileName,
          }),
          ...state.events,
        ],
      };
    }
    case "queueUpload": {
      const upload = state.uploads.find((u) => u.id === action.uploadId);
      if (!upload || upload.status !== "new") return state;
      const pieceId = `p_${upload.id}`;
      const postAt = new Date(Date.parse(action.at) + 3 * DAY).toISOString();
      const piece: Piece = {
        id: pieceId,
        clientId: upload.clientId,
        kind: "video",
        title: upload.note || `Edit of ${upload.fileName}`,
        stage: "edit",
        creatorId: action.creatorId,
        postAt,
        platforms: ["instagram", "tiktok"],
        source: "upload",
        history: [{ at: action.at, text: `Started from the client's clip ${upload.fileName}` }],
      };
      return {
        ...state,
        pieces: [...state.pieces, piece],
        uploads: state.uploads.map((u) => (u.id === upload.id ? { ...u, status: "queued", pieceId } : u)),
      };
    }
    case "invoicePaid": {
      const invoice = state.invoices.find((i) => i.id === action.invoiceId);
      if (!invoice || invoice.status === "paid") return state;
      const client = state.clients.find((c) => c.id === invoice.clientId);
      const status = action.confirmed ? "paid" : "pending";
      if (invoice.status === status) return state;
      const signed = action.confirmed && invoice.kind === "trial";
      return {
        ...state,
        invoices: state.invoices.map((i) => (i.id === invoice.id ? { ...i, status } : i)),
        clients: signed ? state.clients.map((c) => (c.id === invoice.clientId ? { ...c, status: "active" } : c)) : state.clients,
        events: action.confirmed
          ? [
              event(action.at, {
                audience: "team",
                clientId: invoice.clientId,
                title: signed ? `${client?.name ?? "A client"} started their trial` : `${client?.name ?? "A client"} paid`,
                body: `${invoice.label} is paid.`,
              }),
              ...state.events,
            ]
          : state.events,
      };
    }
    case "markRead":
      return {
        ...state,
        events: state.events.map((e) =>
          e.audience === action.audience && (!action.clientId || e.clientId === action.clientId) ? { ...e, read: true } : e,
        ),
      };
    case "replace":
      return action.state;
  }
}

/* ------------------------------------------------------------------ views */

export const hoursLeft = (piece: Piece, now: Date) =>
  piece.sentToClientAt ? Math.round((Date.parse(piece.sentToClientAt) + 48 * HOUR - now.getTime()) / HOUR) : null;

/** Late: its post time has passed and it isn't posted, or the client is past their 48 hours. */
export function isLate(piece: Piece, now: Date) {
  if (piece.stage === "posted" || piece.stage === "scheduled") return false;
  if (Date.parse(piece.postAt) < now.getTime()) return true;
  const left = hoursLeft(piece, now);
  return piece.stage === "client" && left !== null && left < 0;
}

/** What the team needs to touch next, in the order it matters. */
export function needsYou(state: StudioState, now: Date) {
  return {
    review: state.pieces.filter((p) => p.stage === "review"),
    late: state.pieces.filter((p) => isLate(p, now)),
    uploads: state.uploads.filter((u) => u.status === "new"),
    changes: state.pieces.filter((p) => p.changes),
  };
}

export function eventsFor(state: StudioState, audience: Audience, clientId?: string) {
  return state.events
    .filter((e) => e.audience === audience && (!clientId || e.clientId === clientId))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

/** Monthly revenue from clients who are paying now, against the $10k goal. */
export function mrrCents(state: StudioState) {
  return state.clients.filter((c) => c.status === "active").reduce((sum, c) => sum + monthlyCents(c.plan), 0);
}

/** One client's view: only their own pieces, uploads, invoices and alerts. Nothing else leaves this function. */
export function portalView(state: StudioState, clientId: string, now: Date) {
  const client = state.clients.find((c) => c.id === clientId);
  if (!client) return null;
  const pieces = state.pieces
    .filter((p) => p.clientId === clientId)
    .sort((a, b) => Date.parse(a.postAt) - Date.parse(b.postAt));
  const weekStart = startOfWeek(now);
  const twoWeeks = weekStart.getTime() + 14 * DAY;
  return {
    client,
    toApprove: pieces.filter((p) => p.stage === "client"),
    upcoming: pieces.filter((p) => p.stage !== "posted" && Date.parse(p.postAt) < twoWeeks),
    posted: pieces.filter((p) => p.stage === "posted").reverse(),
    uploads: state.uploads.filter((u) => u.clientId === clientId),
    invoices: state.invoices.filter((i) => i.clientId === clientId),
    events: eventsFor(state, "client", clientId),
  };
}

/** Monday 00:00 of the week `now` is in, in UTC terms close enough for grouping by week. */
export function startOfWeek(now: Date) {
  const d = new Date(now);
  d.setUTCHours(0, 0, 0, 0);
  const day = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - day * DAY);
}

/** Pieces each creator owns this week that aren't posted yet, and the next one due. */
export function creatorLoad(state: StudioState) {
  return state.creators.map((creator) => {
    const open = state.pieces
      .filter((p) => p.creatorId === creator.id && STAGE_INDEX[p.stage] < STAGE_INDEX.review)
      .sort((a, b) => Date.parse(a.postAt) - Date.parse(b.postAt));
    return { creator, open, next: open[0] ?? null, changes: open.filter((p) => p.changes).length };
  });
}
