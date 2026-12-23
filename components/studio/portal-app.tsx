"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { APPROVAL_HOURS, EXTRA_CLIP_CENTS, PLANS, cad, clientStatus, cycleCents } from "@/lib/studio/catalog";
import { hoursLeft, portalView } from "@/lib/studio/logic";
import type { Invoice, Piece, Upload } from "@/lib/studio/types";
import { BellButton, EventList, Sheet, Status, Thumb, Toasts, clock, dayKey, dayName, megabytes, sampleSrc, when } from "./parts";
import { useAlertPermission, useArrivals, useStudio } from "./store";

const MAX_CLIP_BYTES = 2_000_000_000;

/**
 * What one client sees: their own pieces and nothing else. It answers the two questions clients ask
 * most ("when is my next video?" and "do you need anything from me?") before they have to ask.
 */
export function PortalApp({ clientId }: { clientId: string }) {
  const { state, now, act } = useStudio();
  const view = portalView(state, clientId, now);
  const { toasts, dismiss } = useArrivals("client", clientId);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [howOpen, setHowOpen] = useState(false);
  const [banner, setBanner] = useState(true);
  if (!view) return null;
  const { client, toApprove, upcoming, posted, uploads, invoices, events } = view;
  const unread = events.filter((e) => !e.read).length;
  const nextPost = upcoming.find((p) => p.stage === "scheduled") ?? upcoming[0];
  const plan = PLANS[client.plan];
  const accent = { "--c": client.color, "--ink": client.ink } as CSSProperties;

  return (
    <div className="min-h-dvh bg-background" style={accent}>
      <Toasts toasts={toasts} onDismiss={dismiss} />

      {banner && (
        <div className="flex items-center justify-center gap-3 bg-night px-4 py-2 text-center text-xs text-oat-on-night/80">
          <span>Sample portal with made-up content, to show how it works.</span>
          <button onClick={() => setBanner(false)} className="underline underline-offset-2" aria-label="Hide this note">
            Hide
          </button>
        </div>
      )}

      <header className="px-5 pb-8 pt-[calc(1.25rem+env(safe-area-inset-top))] text-[var(--ink)]" style={{ background: "var(--c)" }}>
        <div className="mx-auto flex max-w-xl items-center justify-between">
          <p className="text-xs font-medium uppercase tracking-[0.14em] opacity-75">cobuu × {client.name}</p>
          <BellButton
            count={unread}
            onClick={() => {
              setAlertsOpen(true);
            }}
            className="border-[color:var(--ink)]/30 bg-transparent text-[var(--ink)] hover:bg-white/10"
          />
        </div>
        <div className="mx-auto mt-6 max-w-xl">
          <h1 className="font-serif text-5xl leading-[0.95] sm:text-6xl">Hi {client.contactName}</h1>
          <p className="mt-3 text-base opacity-85">
            {toApprove.length > 0
              ? `${toApprove.length === 1 ? "One piece is" : `${toApprove.length} pieces are`} ready for you to approve.`
              : "Nothing needs you right now."}{" "}
            {nextPost && `Next post: ${when(nextPost.postAt, now)}.`}
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-xl space-y-10 px-5 pb-[calc(3rem+env(safe-area-inset-bottom))] pt-6">
        {toApprove.length > 0 && (
          <section aria-labelledby="approve">
            <h2 id="approve" className="text-2xl">
              Ready for you
            </h2>
            <p className="text-sm text-muted">Approve it, or tell us what to change. You have {APPROVAL_HOURS} hours from when it lands.</p>
            <div className="mt-4 space-y-5">
              {toApprove.map((p) => (
                <ApproveCard key={p.id} piece={p} />
              ))}
            </div>
          </section>
        )}

        <section aria-labelledby="coming">
          <h2 id="coming" className="text-2xl">
            Coming up
          </h2>
          <p className="text-sm text-muted">This week and next, with the day each one posts.</p>
          <Timeline pieces={upcoming} />
        </section>

        <UploadBox clientId={client.id} uploads={uploads} included={plan.perWeek} />

        {posted.length > 0 && (
          <section aria-labelledby="posted">
            <h2 id="posted" className="text-2xl">
              Posted
            </h2>
            <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
              {posted.slice(0, 8).map((p) => (
                <li key={p.id}>
                  <Thumb piece={p} client={client} size="md" className="!w-full" />
                  <p className="mt-1.5 line-clamp-2 text-xs font-medium leading-snug">{p.title}</p>
                  <p className="text-[11px] text-muted">{dayName(p.postAt, now)}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="results" className="rounded-3xl bg-surface p-5">
          <h2 id="results" className="text-2xl">
            This month
          </h2>
          <dl className="mt-4 grid grid-cols-3 gap-3">
            {client.results.map((r) => (
              <div key={r.label}>
                <dd className="font-mono text-2xl font-medium tabular-nums leading-none sm:text-3xl">{r.value}</dd>
                <dt className="mt-1.5 text-xs text-muted">{r.label}</dt>
                <p className="mt-0.5 text-xs font-medium text-success">{r.change}</p>
              </div>
            ))}
          </dl>
          <p className="mt-4 border-t border-border pt-3 text-sm">
            <span className="text-muted">What we’re trying: </span>
            {client.experiment}
          </p>
        </section>

        <Billing token={client.token} invoices={invoices} planName={plan.name} weekly={plan.weeklyCents} perWeek={plan.perWeek} cycle={cycleCents(client.plan)} />

        <footer className="space-y-3 border-t border-border pt-6 text-sm text-muted">
          <button onClick={() => setHowOpen(true)} className="font-medium text-foreground underline decoration-dotted underline-offset-4">
            How this portal works
          </button>
          <p className="text-xs">Only you can see this page. It shows {client.name}’s work and nobody else’s.</p>
        </footer>
      </main>

      <Sheet open={alertsOpen} onClose={() => setAlertsOpen(false)} title="Updates">
        <PortalAlertControls />
        <EventList events={events.slice(0, 20)} now={now} empty="No updates yet." />
        {unread > 0 && (
          <button
            onClick={() => act({ type: "markRead", audience: "client", clientId: client.id })}
            className="mt-3 min-h-11 w-full rounded-lg border border-border-strong text-sm font-medium"
          >
            Mark all as read
          </button>
        )}
      </Sheet>

      <Sheet open={howOpen} onClose={() => setHowOpen(false)} title="How this works">
        <ol className="space-y-4 text-sm">
          <How n="1" title="You sign in with a link">
            We email you a sign-in link. No password to remember. It opens this page, made just for {client.name}.
          </How>
          <How n="2" title="Put it on your phone">
            iPhone: tap Share, then Add to Home Screen. Android: tap the menu, then Add to Home screen. It opens like an app.
          </How>
          <How n="3" title="Approve in one tap">
            When something is ready, you get an alert. Approve it, or tell us what to change. Nothing posts without your OK.
          </How>
          <How n="4" title="Send us clips">
            Filmed something good? Drop it in Send us a clip. Clips count toward your plan, or {cad(EXTRA_CLIP_CENTS)} each as an extra.
          </How>
          <How n="5" title="Pay safely">
            Payments run through Stripe’s own secure checkout. We never see your card.
          </How>
        </ol>
      </Sheet>
    </div>
  );
}

function How({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 font-mono text-xs text-accent">{n}</span>
      <div>
        <p className="font-semibold text-foreground">{title}</p>
        <p className="mt-0.5 text-muted">{children}</p>
      </div>
    </li>
  );
}

function PortalAlertControls() {
  const { permission, ask } = useAlertPermission();
  if (permission === "granted") return <p className="mb-2 text-xs text-success">Alerts are on for this phone.</p>;
  if (permission === "unsupported")
    return <p className="mb-3 rounded-xl bg-surface-sunken/60 px-3 py-2 text-xs text-muted">To get alerts on iPhone, add this page to your Home Screen first (Share, then Add to Home Screen), then open it from there.</p>;
  if (permission === "denied") return <p className="mb-2 text-xs text-muted">Alerts are blocked in this browser’s settings.</p>;
  return (
    <button onClick={ask} className="mb-3 min-h-11 w-full rounded-lg text-sm font-medium text-[var(--ink)]" style={{ background: "var(--c)" }}>
      Get alerts on this phone
    </button>
  );
}

/* ------------------------------------------------------------------ approve */

function ApproveCard({ piece }: { piece: Piece }) {
  const { state, now, act } = useStudio();
  const client = state.clients.find((c) => c.id === piece.clientId);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState("");
  const left = hoursLeft(piece, now);

  return (
    <article className="studio-rise overflow-hidden rounded-3xl border border-border bg-surface">
      <div className="flex gap-4 p-4">
        <div className="w-32 shrink-0 sm:w-40">
          {piece.sample !== undefined ? (
            <video
              src={`${sampleSrc(piece.sample)}.mp4`}
              poster={`${sampleSrc(piece.sample)}.jpg`}
              className="aspect-[9/16] w-full rounded-xl bg-night object-cover"
              controls
              playsInline
              muted
              loop
              preload="none"
            />
          ) : (
            <Thumb piece={piece} client={client} size="md" className="!w-full" />
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">{piece.kind === "video" ? "Video" : "Carousel"}</p>
          <h3 className="mt-1 text-lg font-semibold leading-snug">{piece.title}</h3>
          <p className="mt-2 text-sm text-muted">
            Posts {when(piece.postAt, now)}
            <br />
            on <span className="capitalize">{piece.platforms.join(" and ")}</span>
          </p>
          {left !== null && <p className="mt-auto pt-3 text-xs text-muted-soft">{left > 0 ? `${left} hours left to answer` : "Past the 48 hours: we'll check in with you"}</p>}
        </div>
      </div>

      {asking ? (
        <form
          className="border-t border-border p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!note.trim()) return;
            act({ type: "requestChanges", pieceId: piece.id, note });
          }}
        >
          <label htmlFor={`note-${piece.id}`} className="text-sm font-medium">
            What should we change?
          </label>
          <textarea
            id={`note-${piece.id}`}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            autoFocus
            placeholder="For example: open on the pour, and use our new cup."
            className="mt-2 w-full border px-3 py-2 text-sm"
          />
          <div className="mt-2 flex gap-2">
            <button type="submit" disabled={!note.trim()} className="min-h-11 flex-1 rounded-lg bg-foreground text-sm font-medium text-background disabled:opacity-40">
              Send to the team
            </button>
            <button type="button" onClick={() => setAsking(false)} className="min-h-11 rounded-lg px-4 text-sm text-muted">
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-2 border-t border-border">
          <button onClick={() => setAsking(true)} className="min-h-14 text-sm font-medium text-muted transition hover:bg-foreground/5 hover:text-foreground">
            Ask for changes
          </button>
          <button
            onClick={() => act({ type: "approve", pieceId: piece.id })}
            className="min-h-14 text-sm font-semibold text-[var(--ink)] transition active:opacity-90"
            style={{ background: "var(--c)" }}
          >
            Approve
          </button>
        </div>
      )}
    </article>
  );
}

/* ------------------------------------------------------------------ timeline */

function Timeline({ pieces }: { pieces: Piece[] }) {
  const { state, now } = useStudio();
  if (pieces.length === 0) return <p className="mt-4 text-sm text-muted">Your next pieces are being planned.</p>;
  const days: { key: string; iso: string; items: Piece[] }[] = [];
  for (const p of pieces) {
    const key = dayKey(p.postAt);
    const day = days.find((d) => d.key === key);
    if (day) day.items.push(p);
    else days.push({ key, iso: p.postAt, items: [p] });
  }
  const client = state.clients.find((c) => c.id === pieces[0].clientId);
  return (
    <ol className="mt-4 space-y-5">
      {days.map((d) => (
        <li key={d.key} className="grid grid-cols-[4.5rem_1fr] gap-3">
          <p className="pt-1 text-sm font-semibold">{dayName(d.iso, now)}</p>
          <ul className="space-y-2">
            {d.items.map((p) => {
              const s = clientStatus(p.stage, !!p.changes);
              return (
                <li key={p.id} className="flex items-center gap-3 rounded-2xl bg-surface p-2.5 pr-4">
                  <Thumb piece={p} client={client} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{p.title}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                      <span>{clock(p.postAt)}</span>
                      <span aria-hidden>·</span>
                      <Status label={s.label} tone={s.tone} />
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ol>
  );
}

/* ------------------------------------------------------------------ upload */

function UploadBox({ clientId, uploads, included }: { clientId: string; uploads: Upload[]; included: string }) {
  const { now, act } = useStudio();
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const preview = useObjectUrl(file);

  const pick = (f: File | undefined) => {
    setError(null);
    if (!f) return;
    if (!/^(video|image)\//.test(f.type)) return setError("Send a video or a photo.");
    if (f.size > MAX_CLIP_BYTES) return setError("That file is over 2 GB. Trim it, or send a shorter take.");
    setFile(f);
  };

  return (
    <section aria-labelledby="upload">
      <h2 id="upload" className="text-2xl">
        Send us a clip
      </h2>
      <p className="text-sm text-muted">Raw footage is perfect. We’ll cut it, caption it and send it back for your OK.</p>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          pick(e.dataTransfer.files[0]);
        }}
        className={cn("mt-4 rounded-3xl border-2 border-dashed p-4 transition-colors", dragging ? "border-[color:var(--c)] bg-surface" : "border-border-strong")}
      >
        {file ? (
          <div className="flex items-center gap-3">
            {preview && file.type.startsWith("video/") ? (
              <video src={preview} className="h-20 w-12 shrink-0 rounded-lg bg-night object-cover" muted playsInline />
            ) : preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="" className="h-20 w-12 shrink-0 rounded-lg object-cover" />
            ) : null}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{file.name}</p>
              <p className="text-xs text-muted">{megabytes(file.size)}</p>
            </div>
            <button onClick={() => setFile(null)} className="text-xs text-muted underline">
              Change
            </button>
          </div>
        ) : (
          <button onClick={() => input.current?.click()} className="flex w-full flex-col items-center gap-1 py-6 text-center">
            <svg viewBox="0 0 24 24" className="h-7 w-7 text-muted" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 16V4M7 9l5-5 5 5M4 16v3.5h16V16" />
            </svg>
            <span className="text-sm font-semibold">Choose a video or photo</span>
            <span className="text-xs text-muted">or drop it here · up to 2 GB</span>
          </button>
        )}
        <input ref={input} type="file" accept="video/*,image/*" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
      </div>

      {file && (
        <form
          className="mt-3"
          onSubmit={(e) => {
            e.preventDefault();
            act({ type: "upload", clientId, id: `u_${Date.now().toString(36)}`, fileName: file.name, sizeBytes: file.size, note });
            setFile(null);
            setNote("");
          }}
        >
          <label htmlFor="clip-note" className="sr-only">
            A note for the team
          </label>
          <textarea
            id="clip-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="A note for the team (optional): what's it for, what to keep?"
            className="w-full border px-3 py-2 text-sm"
          />
          <button type="submit" className="mt-2 min-h-12 w-full rounded-xl text-sm font-semibold text-[var(--ink)]" style={{ background: "var(--c)" }}>
            Send to the team
          </button>
        </form>
      )}
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
      <p className="mt-2 text-xs text-muted-soft">
        Your plan covers {included} a week; clips you send count toward it. In this sample portal the clip stays on your device.
      </p>

      {uploads.length > 0 && (
        <ul className="mt-4 space-y-2">
          {uploads.map((u) => (
            <li key={u.id} className="flex items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-3">
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{u.fileName}</span>
                <span className="block text-xs text-muted">Sent {dayName(u.at, now).toLowerCase()}</span>
              </span>
              <Status label={u.status === "queued" ? "Being edited" : "With the team"} tone={u.status === "queued" ? "work" : "you"} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function useObjectUrl(file: File | null) {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  return url;
}

/* ------------------------------------------------------------------ billing */

function Billing({
  token,
  invoices,
  planName,
  weekly,
  perWeek,
  cycle,
}: {
  token: string;
  invoices: Invoice[];
  planName: string;
  weekly: number;
  perWeek: string;
  cycle: number;
}) {
  const { now, act } = useStudio();
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "off" | "error" | "done" | "wait"; text: string; invoiceId?: string } | null>(null);
  const open = invoices.filter((i) => i.status === "due" || i.status === "late");
  const history = invoices.filter((i) => i.status === "paid" || i.status === "pending");

  // Back from Stripe: ask the server what Stripe says before showing anything as paid.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const session = params.get("paid");
    if (!session) return;
    window.history.replaceState(null, "", window.location.pathname + window.location.hash);
    fetch(`/api/studio/checkout?session_id=${encodeURIComponent(session)}`)
      .then((r) => r.json())
      .then((res: { paid?: boolean; invoiceId?: string | null; token?: string | null }) => {
        if (!res.invoiceId || res.token !== token) return;
        act({ type: "invoicePaid", invoiceId: res.invoiceId, confirmed: !!res.paid });
        setNotice(
          res.paid
            ? { kind: "done", text: "Payment received. Thank you, we’re starting on your first pieces." }
            : { kind: "wait", text: "Thanks! Your bank is confirming the payment. It shows as paid once Stripe confirms it." },
        );
      })
      .catch(() => setNotice({ kind: "error", text: "We couldn't check the payment just now. Refresh in a minute." }));
  }, [act, token]);

  const pay = async (invoice: Invoice) => {
    setBusy(invoice.id);
    setNotice(null);
    try {
      const res = await fetch("/api/studio/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, invoiceId: invoice.id }),
      });
      const data = (await res.json()) as { url?: string; configured?: boolean; error?: string };
      if (data.url) {
        window.location.assign(data.url);
        return;
      }
      if (data.configured === false) {
        setNotice({
          kind: "off",
          invoiceId: invoice.id,
          text: "Stripe’s test checkout isn’t switched on in this preview yet. Once it is, this button opens Stripe’s secure payment page.",
        });
      } else {
        setNotice({ kind: "error", text: data.error ?? "Something went wrong. Try again." });
      }
    } catch {
      setNotice({ kind: "error", text: "We couldn't reach the payment page. Check your connection and try again." });
    } finally {
      setBusy(null);
    }
  };

  return (
    <section id="billing" aria-labelledby="billing-h" className="scroll-mt-6">
      <h2 id="billing-h" className="text-2xl">
        Plan and billing
      </h2>
      <div className="mt-3 rounded-3xl border border-border bg-surface p-5">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-lg font-semibold">{planName}</p>
          <p className="font-mono text-sm tabular-nums">{cad(weekly)} a week</p>
        </div>
        <p className="mt-1 text-sm text-muted">
          {perWeek[0].toUpperCase() + perWeek.slice(1)}, with scripts, editing, posting and a weekly report. Billed {cad(cycle)} every 4 weeks.
        </p>

        {open.map((i) => (
          <div key={i.id} className="mt-4 rounded-2xl p-4 text-[var(--ink)]" style={{ background: "var(--c)" }}>
            <p className="text-sm opacity-80">{i.status === "late" ? "Overdue" : `Due ${dayName(i.dueAt, now).toLowerCase()}`}</p>
            <div className="mt-1 flex items-baseline justify-between gap-3">
              <p className="font-semibold">{i.label}</p>
              <p className="font-mono text-xl tabular-nums">{cad(i.amountCents)}</p>
            </div>
            <button
              onClick={() => pay(i)}
              disabled={busy === i.id}
              className="mt-3 min-h-12 w-full rounded-xl bg-[var(--ink)] text-sm font-semibold text-[color:var(--c)] transition active:scale-[0.99] disabled:opacity-60"
            >
              {busy === i.id ? "Opening checkout…" : i.kind === "trial" ? `Start my trial · ${cad(i.amountCents)}` : `Pay ${cad(i.amountCents)}`}
            </button>
            <p className="mt-2 text-center text-[11px] opacity-70">Secure checkout by Stripe · card or bank debit</p>
          </div>
        ))}

        {notice && (
          <div
            className={cn(
              "mt-3 rounded-xl px-3 py-2.5 text-sm",
              notice.kind === "done" ? "bg-success-soft text-success" : notice.kind === "error" ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning",
            )}
          >
            <p>{notice.text}</p>
            {notice.kind === "off" && notice.invoiceId && (
              <button
                onClick={() => {
                  act({ type: "invoicePaid", invoiceId: notice.invoiceId!, confirmed: true });
                  setNotice({ kind: "done", text: "Sample only: this is what you see once Stripe confirms the payment." });
                }}
                className="mt-1.5 text-xs font-semibold underline underline-offset-2"
              >
                Show what happens after paying
              </button>
            )}
          </div>
        )}

        {history.length > 0 && (
          <ul className="mt-4 divide-y divide-border border-t border-border">
            {history.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="min-w-0 truncate">{i.label}</span>
                <span className="flex items-center gap-3">
                  <span className="font-mono tabular-nums text-muted">{cad(i.amountCents)}</span>
                  <Status label={i.status === "paid" ? "Paid" : "Confirming"} tone={i.status === "paid" ? "set" : "work"} />
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-xs text-muted">Receipts and card changes live on Stripe’s billing page, linked here after your first payment.</p>
      </div>
    </section>
  );
}
