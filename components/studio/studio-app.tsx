"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore, type DragEvent } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PageHeader, Stat } from "@/components/layout/page-header";
import { ViewTabs } from "@/components/layout/view-tabs";
import {
  MRR_GOAL_CENTS,
  PLANS,
  STAGES,
  STAGE_INDEX,
  cad,
  cycleCents,
  monthlyCents,
  stageLabel,
} from "@/lib/studio/catalog";
import { creatorLoad, eventsFor, hoursLeft, isLate, mrrCents, needsYou } from "@/lib/studio/logic";
import type { Client, Piece, StageKey } from "@/lib/studio/types";
import { BellButton, EventList, Sheet, Status, Thumb, Toasts, ago, megabytes, when } from "./parts";
import { useAlertPermission, useArrivals, useStudio } from "./store";

export function StudioApp({ stripeMode }: { stripeMode: "off" | "test" | "live" }) {
  const { state, now, act, reset } = useStudio();
  const [openPiece, setOpenPiece] = useState<string | null>(null);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const { toasts, dismiss } = useArrivals("team");

  const clients = useMemo(() => new Map(state.clients.map((c) => [c.id, c])), [state.clients]);
  const creators = useMemo(() => new Map(state.creators.map((c) => [c.id, c])), [state.creators]);
  const needs = needsYou(state, now);
  const waiting = state.pieces.filter((p) => p.stage === "client");
  const teamEvents = [...eventsFor(state, "team"), ...eventsFor(state, "creator")].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const unread = teamEvents.filter((e) => !e.read).length;
  const mrr = mrrCents(state);
  const inboxCount = needs.review.length + needs.uploads.length;

  const summary =
    inboxCount + needs.late.length === 0
      ? "Nothing needs you. Every piece is moving."
      : [
          needs.review.length && `${needs.review.length} waiting on your yes`,
          needs.uploads.length && `${needs.uploads.length} new ${needs.uploads.length === 1 ? "clip" : "clips"} from clients`,
          needs.late.length && `${needs.late.length} running late`,
        ]
          .filter(Boolean)
          .join(", ") + ".";

  const piece = openPiece ? state.pieces.find((p) => p.id === openPiece) ?? null : null;

  return (
    <div className="mx-auto w-full max-w-6xl">
      <Toasts toasts={toasts} onDismiss={dismiss} />
      <PageHeader
        eyebrow="Studio · preview with sample clients"
        title="Studio"
        summary={summary}
        actions={
          <>
            <Link href="/portal/demo" target="_blank" className="press inline-flex min-h-11 items-center rounded-lg border border-border-strong px-4 text-sm font-medium hover:bg-foreground/5">
              Open a client portal
            </Link>
            <BellButton
              count={unread}
              onClick={() => {
                setAlertsOpen(true);
              }}
            />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Your yes" value={needs.review.length} sub="Checked before clients see it" href="#inbox" alert={needs.review.length > 0} />
        <Stat label="With clients" value={waiting.length} sub="Waiting on an approval" href="#pipeline" />
        <Stat label="Late" value={needs.late.length} sub="Past post time or 48 hours" href="#pipeline" alert={needs.late.length > 0} />
        <Stat label="Monthly revenue" value={cad(mrr)} sub={`${Math.round((mrr / MRR_GOAL_CENTS) * 100)}% of ${cad(MRR_GOAL_CENTS)}`} href="#money" />
      </div>

      <ViewTabs
        label="Studio views"
        className="mt-6"
        views={[
          {
            id: "pipeline",
            label: "Pipeline",
            content: <Pipeline clients={clients} creators={creators} onOpen={setOpenPiece} />,
          },
          {
            id: "inbox",
            label: "Inbox",
            badge: inboxCount || undefined,
            content: <Inbox clients={clients} onOpen={setOpenPiece} />,
          },
          { id: "clients", label: "Clients", content: <Clients /> },
          { id: "creators", label: "Creators", content: <Creators clients={clients} onOpen={setOpenPiece} /> },
          { id: "money", label: "Money", content: <Money stripeMode={stripeMode} /> },
        ]}
      />

      <p className="mt-10 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-soft">
        <span>Sample clients and creators. Changes stay in this browser until the studio is saved to the database.</span>
        <button onClick={reset} className="underline decoration-dotted underline-offset-2 hover:text-muted">
          Start the preview over
        </button>
      </p>

      <PieceSheet piece={piece} client={piece ? clients.get(piece.clientId) : undefined} onClose={() => setOpenPiece(null)} />

      <Sheet open={alertsOpen} onClose={() => setAlertsOpen(false)} title="Alerts">
        <AlertControls />
        <EventList events={teamEvents.slice(0, 30)} now={now} empty="No alerts yet." />
        {unread > 0 && (
          <Button
            variant="outline"
            className="mt-3 w-full"
            onClick={() => {
              act({ type: "markRead", audience: "team" });
              act({ type: "markRead", audience: "creator" });
            }}
          >
            Mark all as read
          </Button>
        )}
      </Sheet>
    </div>
  );
}

/* ------------------------------------------------------------------ pipeline */

function Pipeline({
  clients,
  creators,
  onOpen,
}: {
  clients: Map<string, Client>;
  creators: Map<string, { name: string }>;
  onOpen: (id: string) => void;
}) {
  const { state, now, act } = useStudio();
  const [clientFilter, setClientFilter] = useState("all");
  const [creatorFilter, setCreatorFilter] = useState("all");
  const [over, setOver] = useState<StageKey | null>(null);

  const shown = state.pieces
    .filter((p) => (clientFilter === "all" || p.clientId === clientFilter) && (creatorFilter === "all" || p.creatorId === creatorFilter))
    .sort((a, b) => Date.parse(a.postAt) - Date.parse(b.postAt));

  const drop = (stage: StageKey) => (e: DragEvent) => {
    e.preventDefault();
    setOver(null);
    const id = e.dataTransfer.getData("text/plain");
    const p = state.pieces.find((x) => x.id === id);
    if (!p || p.stage === stage) return;
    // Approval belongs to the client: dragging into Scheduled from the client's column isn't the team's call.
    if (p.stage === "client" && STAGE_INDEX[stage] > STAGE_INDEX.client) return;
    act({ type: "move", pieceId: id, stage });
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        <select value={clientFilter} onChange={(e) => setClientFilter(e.target.value)} className="min-h-11 border px-3 text-sm" aria-label="Client">
          <option value="all">Every client</option>
          {state.clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select value={creatorFilter} onChange={(e) => setCreatorFilter(e.target.value)} className="min-h-11 border px-3 text-sm" aria-label="Creator">
          <option value="all">Every creator</option>
          {state.creators.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <p className="ml-auto hidden self-center text-xs text-muted-soft md:block">Drag a card to move it, or use its button.</p>
      </div>

      <div className="studio-board -mx-4 flex gap-3 overflow-x-auto px-4 pb-4 md:-mx-10 md:px-10">
        {STAGES.map((stage) => {
          const items = shown.filter((p) => p.stage === stage.key);
          return (
            <section
              key={stage.key}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(stage.key);
              }}
              onDragLeave={() => setOver((o) => (o === stage.key ? null : o))}
              onDrop={drop(stage.key)}
              className={cn(
                "flex w-[17rem] shrink-0 flex-col rounded-3xl p-2.5 transition-colors",
                over === stage.key ? "bg-accent-soft" : "bg-surface-sunken/50",
              )}
            >
              <header className="px-1.5 pb-2 pt-1">
                <div className="flex items-baseline justify-between">
                  <p className="eyebrow">{stage.label}</p>
                  <span className="font-mono text-xs text-muted">{items.length}</span>
                </div>
                <p className="mt-0.5 text-[11px] leading-snug text-muted-soft">{stage.hint}</p>
              </header>
              <ul className="flex flex-1 flex-col gap-2">
                {items.map((p) => (
                  <PieceCard key={p.id} piece={p} client={clients.get(p.clientId)} creator={creators.get(p.creatorId)?.name} now={now} onOpen={onOpen} />
                ))}
                {items.length === 0 && <li className="rounded-2xl border border-dashed border-border-strong px-3 py-6 text-center text-xs text-muted-soft">Nothing here</li>}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function PieceCard({ piece, client, creator, now, onOpen }: { piece: Piece; client?: Client; creator?: string; now: Date; onOpen: (id: string) => void }) {
  const { act } = useStudio();
  const late = isLate(piece, now);
  const i = STAGE_INDEX[piece.stage];
  const next = STAGES[i + 1];
  const left = hoursLeft(piece, now);

  return (
    <li
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", piece.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      className="group rounded-2xl border border-border bg-surface p-3 shadow-[0_1px_2px_rgba(33,24,16,0.04)] transition hover:border-border-strong"
    >
      <button onClick={() => onOpen(piece.id)} className="flex w-full gap-3 text-left">
        <Thumb piece={piece} client={client} />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-sm font-semibold leading-snug">{piece.title}</span>
          <span className="mt-1 flex items-center gap-1.5 text-xs text-muted">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: client?.color }} />
            <span className="truncate">{client?.name}</span>
          </span>
          <span className="mt-0.5 block text-xs text-muted-soft">
            {creator} · {when(piece.postAt, now)}
          </span>
        </span>
      </button>

      {(late || piece.changes || piece.source === "upload") && (
        <div className="mt-2 space-y-1">
          {late && <Status label="Late" tone="late" />}
          {piece.changes && <p className="rounded-lg bg-accent-soft/60 px-2 py-1.5 text-xs text-accent">Changes asked: “{piece.changes}”</p>}
          {piece.source === "upload" && <p className="text-xs text-muted">From the client’s clip</p>}
        </div>
      )}

      {piece.stage === "client" ? (
        <p className={cn("mt-2.5 text-xs", left !== null && left < 0 ? "font-medium text-danger" : "text-muted")}>
          {left !== null && left < 0 ? `Past the 48 hours. Follow up with ${client?.contactName ?? "them"}.` : `Waiting on ${client?.contactName ?? "the client"} · ${left} h left`}
        </p>
      ) : next ? (
        <Button
          size="sm"
          variant={piece.stage === "review" ? "primary" : "outline"}
          className="mt-2.5 w-full"
          onClick={() => act({ type: "advance", pieceId: piece.id })}
        >
          {piece.stage === "review" ? "Send to client" : `Move to ${next.label}`}
        </Button>
      ) : null}
    </li>
  );
}

function PieceSheet({ piece, client, onClose }: { piece: Piece | null; client?: Client; onClose: () => void }) {
  const { state, now, act } = useStudio();
  if (!piece) return null;
  return (
    <Sheet open onClose={onClose} title={piece.title}>
      <div className="flex gap-4">
        <Thumb piece={piece} client={client} size="md" />
        <dl className="grid flex-1 grid-cols-[auto_1fr] content-start gap-x-4 gap-y-1.5 text-sm">
          <dt className="text-muted">Client</dt>
          <dd>{client?.name}</dd>
          <dt className="text-muted">Kind</dt>
          <dd className="capitalize">{piece.kind}</dd>
          <dt className="text-muted">Posts</dt>
          <dd>{when(piece.postAt, now)}</dd>
          <dt className="text-muted">Where</dt>
          <dd className="capitalize">{piece.platforms.join(", ")}</dd>
        </dl>
      </div>

      {piece.changes && <p className="mt-4 rounded-xl bg-accent-soft/60 px-3 py-2 text-sm text-accent">{client?.contactName} asked: “{piece.changes}”</p>}

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block text-xs text-muted">Stage</span>
          <select
            value={piece.stage}
            onChange={(e) => act({ type: "move", pieceId: piece.id, stage: e.target.value as StageKey })}
            className="min-h-11 w-full border px-3"
          >
            {STAGES.map((s) => (
              <option key={s.key} value={s.key} disabled={piece.stage === "client" && STAGE_INDEX[s.key] > STAGE_INDEX.client}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs text-muted">Creator</span>
          <select value={piece.creatorId} onChange={(e) => act({ type: "assign", pieceId: piece.id, creatorId: e.target.value })} className="min-h-11 w-full border px-3">
            {state.creators.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {piece.stage === "client" && <p className="mt-2 text-xs text-muted">Only the client can approve. They do it from their portal.</p>}

      <h3 className="mt-6 text-sm">History</h3>
      <ol className="mt-2 space-y-1.5 border-l border-border-strong pl-4">
        {[...piece.history].reverse().map((h, i) => (
          <li key={i} className="text-sm">
            <span className="text-foreground">{h.text}</span> <span className="text-xs text-muted-soft">· {ago(h.at, now)}</span>
          </li>
        ))}
      </ol>

      {client && (
        <Link href={`/portal/${client.token}`} target="_blank" className="mt-6 inline-flex text-sm font-medium text-accent underline-offset-2 hover:underline">
          See it the way {client.contactName} does
        </Link>
      )}
    </Sheet>
  );
}

/* ------------------------------------------------------------------ inbox */

function Inbox({ clients, onOpen }: { clients: Map<string, Client>; onOpen: (id: string) => void }) {
  const { state, now, act } = useStudio();
  const needs = needsYou(state, now);
  const [creatorFor, setCreatorFor] = useState<Record<string, string>>({});

  const empty = needs.review.length + needs.uploads.length + needs.changes.length + needs.late.length === 0;

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <div className="space-y-6">
        {empty && <p className="rounded-2xl border border-dashed border-border-strong px-4 py-8 text-center text-sm text-muted">You’re clear. Nothing is waiting on you.</p>}

        {needs.review.length > 0 && (
          <Group title="Your yes" hint="Through QA. The client sees it once you send it.">
            {needs.review.map((p) => (
              <Row key={p.id} piece={p} client={clients.get(p.clientId)} onOpen={onOpen}>
                <Button size="sm" onClick={() => act({ type: "advance", pieceId: p.id })}>
                  Send to client
                </Button>
                <Button size="sm" variant="ghost" onClick={() => act({ type: "move", pieceId: p.id, stage: "edit" })}>
                  Back to edit
                </Button>
              </Row>
            ))}
          </Group>
        )}

        {needs.uploads.length > 0 && (
          <Group title="Clips from clients" hint="Each one becomes an edit, counted in their plan or billed as an extra.">
            {needs.uploads.map((u) => {
              const client = clients.get(u.clientId);
              const chosen = creatorFor[u.id] ?? state.creators[0]?.id;
              return (
                <li key={u.id} className="rounded-2xl border border-border bg-surface p-4">
                  <div className="flex items-start gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-[10px] font-semibold uppercase" style={{ background: client?.color, color: client?.ink }}>
                      clip
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{u.fileName}</p>
                      <p className="text-xs text-muted">
                        {client?.name} · {megabytes(u.sizeBytes)} · {ago(u.at, now)}
                      </p>
                      {u.note && <p className="mt-1.5 text-sm">“{u.note}”</p>}
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <select
                      value={chosen}
                      onChange={(e) => setCreatorFor((m) => ({ ...m, [u.id]: e.target.value }))}
                      className="min-h-9 border px-2 text-xs"
                      aria-label="Give it to"
                    >
                      {state.creators.map((c) => (
                        <option key={c.id} value={c.id}>
                          Give to {c.name}
                        </option>
                      ))}
                    </select>
                    <Button size="sm" onClick={() => act({ type: "queueUpload", uploadId: u.id, creatorId: chosen })}>
                      Add to the edit queue
                    </Button>
                  </div>
                </li>
              );
            })}
          </Group>
        )}

        {needs.changes.length > 0 && (
          <Group title="Changes asked" hint="Back in Edit with the client's note.">
            {needs.changes.map((p) => (
              <Row key={p.id} piece={p} client={clients.get(p.clientId)} onOpen={onOpen} note={p.changes} />
            ))}
          </Group>
        )}

        {needs.late.length > 0 && (
          <Group title="Running late" hint="Past post time, or the client is past 48 hours.">
            {needs.late.map((p) => (
              <Row key={p.id} piece={p} client={clients.get(p.clientId)} onOpen={onOpen} note={`${stageLabel(p.stage)} · was due ${when(p.postAt, now)}`} />
            ))}
          </Group>
        )}
      </div>

      <aside className="rounded-3xl bg-surface-sunken/50 p-4">
        <h3 className="text-sm">Who gets told what</h3>
        <dl className="mt-3 space-y-3 text-sm">
          <Rule who="Clients" what="A piece is ready to approve, a piece is posted, an invoice is due." />
          <Rule who="Creators" what="A client sends a clip, a client asks for changes, something is due tomorrow." />
          <Rule who="You" what="A client approves or asks for changes, a piece is late, an invoice is paid or overdue, a trial starts." />
        </dl>
        <p className="mt-4 text-xs text-muted">On phones these arrive as alerts from the PersonalOS app on the Home Screen, with email as the backup.</p>
      </aside>
    </div>
  );
}

function Rule({ who, what }: { who: string; what: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wider text-muted">{who}</dt>
      <dd className="mt-0.5">{what}</dd>
    </div>
  );
}

function Group({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="text-base">{title}</h3>
      <p className="text-xs text-muted">{hint}</p>
      <ul className="mt-3 space-y-2">{children}</ul>
    </section>
  );
}

function Row({ piece, client, onOpen, note, children }: { piece: Piece; client?: Client; onOpen: (id: string) => void; note?: string; children?: React.ReactNode }) {
  const { now } = useStudio();
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface p-3">
      <button onClick={() => onOpen(piece.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <Thumb piece={piece} client={client} size="xs" />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{piece.title}</span>
          <span className="block truncate text-xs text-muted">
            {client?.name} · {note ?? when(piece.postAt, now)}
          </span>
        </span>
      </button>
      {children && <div className="flex gap-1.5">{children}</div>}
    </li>
  );
}

function AlertControls() {
  const { permission, ask } = useAlertPermission();
  if (permission === "granted") return <p className="mb-2 text-xs text-success">Alerts are on for this device.</p>;
  if (permission === "unsupported")
    return <p className="mb-2 text-xs text-muted">This browser can’t show alerts. On iPhone, add PersonalOS to the Home Screen first.</p>;
  if (permission === "denied") return <p className="mb-2 text-xs text-muted">Alerts are blocked in this browser’s settings.</p>;
  return (
    <Button variant="outline" size="sm" className="mb-3" onClick={ask}>
      Turn on alerts for this device
    </Button>
  );
}

/* ------------------------------------------------------------------ clients */

const noSubscribe = () => () => {};

function useOrigin() {
  return useSyncExternalStore(noSubscribe, () => window.location.origin, () => "");
}

function Clients() {
  const { state, now } = useStudio();
  const origin = useOrigin();
  const [inviting, setInviting] = useState<Client | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const copy = async (client: Client) => {
    try {
      await navigator.clipboard.writeText(`${origin}/portal/${client.token}`);
      setCopied(client.id);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      /* clipboard blocked; the address is on screen */
    }
  };

  return (
    <div>
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {state.clients.map((c) => {
          const mine = state.pieces.filter((p) => p.clientId === c.id);
          const due = state.invoices.find((i) => i.clientId === c.id && (i.status === "due" || i.status === "late"));
          return (
            <article key={c.id} className="flex flex-col rounded-2xl border border-border bg-surface p-4">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 h-9 w-9 shrink-0 rounded-xl" style={{ background: c.color }} />
                <div className="min-w-0">
                  <h3 className="truncate text-base">{c.name}</h3>
                  <p className="text-xs text-muted">{c.trade}</p>
                </div>
              </div>
              <p className="mt-3 text-sm">
                <span className="font-semibold">{PLANS[c.plan].name}</span>
                <span className="text-muted">
                  {" "}
                  · {cad(PLANS[c.plan].weeklyCents)} a week, {cad(cycleCents(c.plan))} every 4 weeks
                </span>
              </p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                <Status
                  label={c.status === "trial" ? "Trial, not paid yet" : c.status === "active" ? "Active" : "Paused"}
                  tone={c.status === "active" ? "set" : "you"}
                />
                {due && <Status label={due.status === "late" ? "Invoice overdue" : `Invoice due ${when(due.dueAt, now).split(",")[0]}`} tone={due.status === "late" ? "late" : "work"} />}
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                <Mini label="In the works" value={mine.filter((p) => STAGE_INDEX[p.stage] < STAGE_INDEX.client).length} />
                <Mini label="With them" value={mine.filter((p) => p.stage === "client").length} />
                <Mini label="Posted" value={mine.filter((p) => p.stage === "posted").length} />
              </dl>

              <div className="mt-4 border-t border-border pt-3">
                <p className="text-xs text-muted">Portal for {c.contactName}</p>
                <p className="mt-0.5 truncate font-mono text-xs">{origin ? `${origin.replace(/^https?:\/\//, "")}/portal/${c.token}` : `/portal/${c.token}`}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Button size="sm" onClick={() => setInviting(c)}>
                    Send sign-in link
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => copy(c)}>
                    {copied === c.id ? "Copied" : "Copy link"}
                  </Button>
                  <Link href={`/portal/${c.token}`} target="_blank" className="press inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-medium text-muted hover:bg-foreground/5 hover:text-foreground">
                    Open
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <HowClientsGetIn />

      <Sheet open={!!inviting} onClose={() => setInviting(null)} title="Sign-in link">
        {inviting && (
          <>
            <p className="text-sm text-muted">This is the email {inviting.contactName} gets. The link signs them in to their own portal, with no password.</p>
            <div className="mt-4 rounded-2xl border border-border bg-background p-4 text-sm">
              <p className="text-xs text-muted">To: {inviting.contactEmail}</p>
              <p className="text-xs text-muted">Subject: Your cobuu portal</p>
              <div className="mt-3 space-y-2">
                <p>Hi {inviting.contactName},</p>
                <p>Here’s your portal. It shows every video and carousel we’re making for {inviting.name}, when each one posts, and anything that needs your OK.</p>
                <p className="font-medium text-accent">Open my portal →</p>
                <p className="text-xs text-muted">This link works for 7 days. On your phone, add the page to your Home Screen to get alerts.</p>
              </div>
            </div>
            <p className="mt-4 rounded-xl bg-warning-soft px-3 py-2 text-xs text-warning">
              Sending is off in this preview: no email goes out. It turns on with the go-live steps. Until then, copy the link and send it yourself.
            </p>
            <Button variant="outline" className="mt-3 w-full" onClick={() => copy(inviting)}>
              {copied === inviting.id ? "Copied" : "Copy the portal link"}
            </Button>
          </>
        )}
      </Sheet>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl bg-background/70 px-2 py-2">
      <dd className="font-mono text-lg tabular-nums leading-none">{value}</dd>
      <dt className="mt-1 text-[11px] text-muted">{label}</dt>
    </div>
  );
}

const STEPS = [
  { n: "1", title: "You add them", body: "From their client card, tap Send sign-in link." },
  { n: "2", title: "They get an email", body: "One link, no password. It opens their portal." },
  { n: "3", title: "It lives on their phone", body: "Add to Home Screen, and it opens like an app with alerts." },
  { n: "4", title: "Only their own work", body: "Their videos, clips, results and invoices. Nobody else's." },
];

export function HowClientsGetIn() {
  return (
    <section className="mt-8 rounded-3xl bg-night p-5 text-oat-on-night sm:p-7">
      <p className="eyebrow !text-caramel">How clients get in</p>
      <h3 className="mt-1 font-serif text-3xl font-extrabold uppercase leading-none">Four steps, one link</h3>
      <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((s) => (
          <li key={s.n} className="border-t border-oat-on-night/15 pt-3">
            <span className="font-mono text-xs text-caramel">{s.n}</span>
            <p className="mt-1 font-semibold">{s.title}</p>
            <p className="mt-1 text-sm text-oat-on-night/70">{s.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ------------------------------------------------------------------ creators */

function Creators({ clients, onOpen }: { clients: Map<string, Client>; onOpen: (id: string) => void }) {
  const { state, now } = useStudio();
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {creatorLoad(state).map(({ creator, open, next, changes }) => (
        <article key={creator.id} className="rounded-2xl border border-border bg-surface p-4">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-lg">{creator.name}</h3>
            <span className="text-xs text-muted">
              {creator.pods} {creator.pods === 1 ? "pod" : "pods"} a week
            </span>
          </div>
          <p className="mt-1 text-sm text-muted">
            {open.length} open{changes ? `, ${changes} with changes asked` : ""}
            {next ? `. Next up: “${next.title}”, posts ${when(next.postAt, now)}.` : "."}
          </p>
          <ul className="mt-3 space-y-1.5">
            {open.map((p) => (
              <li key={p.id}>
                <button onClick={() => onOpen(p.id)} className="flex w-full items-center gap-3 rounded-xl px-1.5 py-1 text-left hover:bg-foreground/5">
                  <Thumb piece={p} client={clients.get(p.clientId)} size="xs" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{p.title}</span>
                    <span className="block text-xs text-muted">
                      {stageLabel(p.stage)} · {clients.get(p.clientId)?.name}
                    </span>
                  </span>
                  {isLate(p, now) && <Status label="Late" tone="late" />}
                </button>
              </li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ money */

function Money({ stripeMode }: { stripeMode: "off" | "test" | "live" }) {
  const { state, now } = useStudio();
  const clients = new Map(state.clients.map((c) => [c.id, c]));
  const mrr = mrrCents(state);
  const pct = Math.min(100, (mrr / MRR_GOAL_CENTS) * 100);
  const pods = state.clients.filter((c) => c.status === "active").reduce((s, c) => s + PLANS[c.plan].pods, 0);
  const trialValue = state.clients.filter((c) => c.status === "trial").reduce((s, c) => s + monthlyCents(c.plan), 0);
  const invoices = [...state.invoices].sort((a, b) => Date.parse(b.dueAt) - Date.parse(a.dueAt));

  return (
    <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
      <div>
        <section className="rounded-3xl border border-border bg-surface p-5">
          <p className="text-xs text-muted">Monthly revenue from paying clients</p>
          <p className="mt-1 font-mono text-5xl font-medium tabular-nums leading-none">{cad(mrr)}</p>
          <div className="mt-4 h-3 overflow-hidden rounded-full bg-surface-sunken">
            <div className="fx-grow-x h-full rounded-full bg-foreground" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 text-sm text-muted">
            {cad(MRR_GOAL_CENTS - mrr)} to go to {cad(MRR_GOAL_CENTS)}. {pods} {pods === 1 ? "pod" : "pods"} sold.
            {trialValue > 0 && ` A trial that converts adds ${cad(trialValue)}.`}
          </p>
        </section>

        <h3 className="mt-6 text-base">Invoices</h3>
        <ul className="mt-2 divide-y divide-border rounded-2xl border border-border bg-surface">
          {invoices.map((i) => (
            <li key={i.id} className="flex items-center gap-3 px-4 py-3">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: clients.get(i.clientId)?.color }} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{clients.get(i.clientId)?.name}</span>
                <span className="block truncate text-xs text-muted">
                  {i.label} · due {when(i.dueAt, now).split(",")[0]}
                </span>
              </span>
              <span className="font-mono text-sm tabular-nums">{cad(i.amountCents)}</span>
              <Status
                className="w-20 justify-end"
                label={i.status === "paid" ? "Paid" : i.status === "pending" ? "Confirming" : i.status === "late" ? "Overdue" : "Due"}
                tone={i.status === "paid" ? "set" : i.status === "late" ? "late" : i.status === "pending" ? "work" : "you"}
              />
            </li>
          ))}
        </ul>
      </div>

      <aside className="space-y-3">
        <section className="rounded-3xl bg-surface-sunken/50 p-5">
          <h3 className="text-sm">Payments</h3>
          <p className="mt-1">
            <Status
              label={stripeMode === "test" ? "Stripe test mode is on" : stripeMode === "live" ? "Stripe is live" : "Stripe isn't connected in this preview"}
              tone={stripeMode === "off" ? "you" : "set"}
            />
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <span className="font-semibold">Trial:</span> the client pays two weeks up front from their portal, on Stripe’s own checkout.
            </li>
            <li>
              <span className="font-semibold">Plan:</span> an invoice every 4 weeks, by card or bank debit.
            </li>
            <li>
              <span className="font-semibold">Paid means paid:</span> only Stripe’s signed message marks money received, never the thank-you page.
            </li>
          </ul>
          <p className="mt-3 text-xs text-muted">Taking real money needs cobuu’s own Stripe account and your go-ahead. Live keys are refused until then.</p>
        </section>
        <Link href="/portal/demo#billing" target="_blank" className="press block rounded-2xl border border-border-strong px-4 py-3 text-sm font-medium hover:bg-foreground/5">
          Try the trial checkout as a client →
        </Link>
      </aside>
    </div>
  );
}

