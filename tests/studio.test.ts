/**
 * The cobuu studio: the pipeline's rules, who hears about what, what each client can see,
 * and the Stripe checks. Nothing here reaches Stripe or a database.
 */
import { createHmac } from "node:crypto";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { reduce, isLate, mrrCents, portalView, needsYou } from "@/lib/studio/logic";
import { DEMO_TOKEN, clientByToken, seedDemo } from "@/lib/studio/demo";
import { PLANS, cad, cycleCents, monthlyCents, trialCents } from "@/lib/studio/catalog";
import { checkoutAllowed, checkoutForm, keyMode, verifyWebhook } from "@/lib/studio/stripe";

const now = new Date("2026-12-23T18:00:00Z");
const at = "2026-12-23T18:05:00Z";
const fresh = () => seedDemo(now);
const piece = (s: ReturnType<typeof fresh>, id: string) => s.pieces.find((p) => p.id === id)!;

describe("pipeline", () => {
  it("moves a card one stage at a time and tells you when it needs your yes", () => {
    const s = reduce(fresh(), { type: "advance", pieceId: "n2", at }); // QA -> Your yes
    expect(piece(s, "n2").stage).toBe("review");
    expect(s.events[0]).toMatchObject({ audience: "team", pieceId: "n2" });
  });

  it("tells the client when a piece reaches them, and starts their 48 hours", () => {
    const s = reduce(fresh(), { type: "advance", pieceId: "n1", at }); // Your yes -> Client
    expect(piece(s, "n1")).toMatchObject({ stage: "client", sentToClientAt: at });
    expect(s.events[0]).toMatchObject({ audience: "client", clientId: "c_northline", pieceId: "n1" });
  });

  it("never lets the team approve on the client's behalf", () => {
    const s = reduce(fresh(), { type: "advance", pieceId: "j1", at });
    expect(piece(s, "j1").stage).toBe("client");
  });

  it("schedules a piece the client approves and tells the team", () => {
    const s = reduce(fresh(), { type: "approve", pieceId: "j1", at });
    expect(piece(s, "j1").stage).toBe("scheduled");
    expect(s.events.some((e) => e.audience === "team" && e.title.includes("approved"))).toBe(true);
  });

  it("sends a change request back to edit, with the note, to the creator and to you", () => {
    const s = reduce(fresh(), { type: "requestChanges", pieceId: "j2", note: "Use the new cups", at });
    expect(piece(s, "j2")).toMatchObject({ stage: "edit", changes: "Use the new cups" });
    const told = s.events.filter((e) => e.pieceId === "j2").map((e) => e.audience);
    expect(told).toEqual(expect.arrayContaining(["creator", "team"]));
  });

  it("ignores an empty change request", () => {
    const before = fresh();
    expect(reduce(before, { type: "requestChanges", pieceId: "j2", note: "  ", at })).toBe(before);
  });

  it("clears the change note once the fixed piece goes back to the client", () => {
    let s = reduce(fresh(), { type: "requestChanges", pieceId: "j2", note: "Shorter", at });
    s = reduce(s, { type: "move", pieceId: "j2", stage: "client", at });
    expect(piece(s, "j2").changes).toBeUndefined();
  });

  it("turns a client's clip into an edit for the creator you pick", () => {
    let s = reduce(fresh(), { type: "upload", clientId: "c_juniper", id: "u1", fileName: "latte.mov", sizeBytes: 10, note: "Morning rush", at });
    expect(s.events.filter((e) => e.clientId === "c_juniper" && e.title.includes("clip")).map((e) => e.audience)).toEqual(["team", "creator"]);
    s = reduce(s, { type: "queueUpload", uploadId: "u1", creatorId: "k_theo", at });
    const made = piece(s, "p_u1");
    expect(made).toMatchObject({ stage: "edit", creatorId: "k_theo", source: "upload", title: "Morning rush" });
    expect(s.uploads.find((u) => u.id === "u1")?.status).toBe("queued");
  });

  it("flags late pieces: past post time, or the client past 48 hours", () => {
    const s = fresh();
    expect(isLate(piece(s, "o1"), now)).toBe(true);
    expect(isLate(piece(s, "j1"), now)).toBe(false);
    expect(needsYou(s, now).late.map((p) => p.id)).toContain("o1");
  });
});

describe("client portal", () => {
  it("opens only the client behind the token", () => {
    expect(clientByToken(DEMO_TOKEN)?.id).toBe("c_juniper");
    expect(clientByToken("nope")).toBeNull();
  });

  it("shows a client their own work and nobody else's", () => {
    const s = reduce(fresh(), { type: "upload", clientId: "c_pedal", id: "u2", fileName: "x.mov", sizeBytes: 1, note: "", at });
    const view = portalView(s, "c_juniper", now)!;
    const all = [...view.toApprove, ...view.upcoming, ...view.posted];
    expect(all.length).toBeGreaterThan(0);
    expect(all.every((p) => p.clientId === "c_juniper")).toBe(true);
    expect(view.uploads.every((u) => u.clientId === "c_juniper")).toBe(true);
    expect(view.invoices.every((i) => i.clientId === "c_juniper")).toBe(true);
    expect(view.events.every((e) => e.audience === "client" && e.clientId === "c_juniper")).toBe(true);
  });
});

describe("money", () => {
  it("prices plans per pod, billed every 4 weeks", () => {
    expect(PLANS.starter.weeklyCents).toBe(25_000);
    expect(trialCents("starter")).toBe(50_000);
    expect(cycleCents("core")).toBe(400_000);
    expect(monthlyCents("lite")).toBe(216_667);
    expect(cad(50_000)).toBe("$500");
  });

  it("counts a trial in monthly revenue once it's paid, and tells the team", () => {
    const before = fresh();
    const s = reduce(before, { type: "invoicePaid", invoiceId: "i_j_trial", confirmed: true, at });
    expect(s.clients.find((c) => c.id === "c_juniper")?.status).toBe("active");
    expect(mrrCents(s) - mrrCents(before)).toBe(monthlyCents("starter"));
    expect(s.events[0].title).toContain("started their trial");
  });

  it("keeps an unconfirmed payment as pending, without counting it", () => {
    const s = reduce(fresh(), { type: "invoicePaid", invoiceId: "i_j_trial", confirmed: false, at });
    expect(s.invoices.find((i) => i.id === "i_j_trial")?.status).toBe("pending");
    expect(s.clients.find((c) => c.id === "c_juniper")?.status).toBe("trial");
  });
});

describe("stripe", () => {
  it("tells test keys from live ones and refuses live unless switched on", () => {
    expect(keyMode(undefined)).toBe("off");
    expect(keyMode("sk_test_abc")).toBe("test");
    expect(keyMode("rk_live_abc")).toBe("live");
    expect(checkoutAllowed("test", false)).toBe(true);
    expect(checkoutAllowed("live", false)).toBe(false);
    expect(checkoutAllowed("live", true)).toBe(true);
    expect(checkoutAllowed("off", true)).toBe(false);
  });

  it("builds a checkout in Canadian dollars that returns to the client's portal", () => {
    const form = checkoutForm({ amountCents: 50_000, productName: "Trial", token: "demo", invoiceId: "i_j_trial", origin: "https://x.test" });
    expect(form.get("line_items[0][price_data][unit_amount]")).toBe("50000");
    expect(form.get("line_items[0][price_data][currency]")).toBe("cad");
    expect(form.get("success_url")).toBe("https://x.test/portal/demo?paid={CHECKOUT_SESSION_ID}#billing");
    expect([...form.keys()].some((k) => k.startsWith("payment_method_types"))).toBe(false);
  });

  it("accepts only fresh events signed with the webhook secret", () => {
    const secret = "whsec_test";
    const body = '{"id":"evt_1","type":"checkout.session.completed"}';
    const t = Math.floor(now.getTime() / 1000);
    const sig = createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");
    expect(verifyWebhook(body, `t=${t},v1=${sig}`, secret, now.getTime())).toBe(true);
    expect(verifyWebhook(body, `t=${t},v1=${sig}`, "whsec_other", now.getTime())).toBe(false);
    expect(verifyWebhook(body + " ", `t=${t},v1=${sig}`, secret, now.getTime())).toBe(false);
    expect(verifyWebhook(body, `t=${t},v1=${sig}`, secret, now.getTime() + 600_000)).toBe(false);
    expect(verifyWebhook(body, null, secret)).toBe(false);
  });
});

describe("checkout route", () => {
  afterEach(() => vi.unstubAllEnvs());
  const post = async (body: unknown) => {
    const { POST } = await import("../app/api/studio/checkout/route");
    return POST(new Request("https://x.test/api/studio/checkout", { method: "POST", body: JSON.stringify(body) }));
  };

  it("refuses an unknown portal", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    expect((await post({ token: "nope", invoiceId: "i_j_trial" })).status).toBe(404);
  });

  it("refuses another client's invoice", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    expect((await post({ token: DEMO_TOKEN, invoiceId: "i_o_2" })).status).toBe(404);
  });

  it("says when Stripe isn't connected instead of failing", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    const res = await post({ token: DEMO_TOKEN, invoiceId: "i_j_trial" });
    expect(await res.json()).toMatchObject({ configured: false });
  });

  it("won't take live money unless that's switched on", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_x");
    vi.stubEnv("STUDIO_ALLOW_LIVE_PAYMENTS", "");
    expect((await post({ token: DEMO_TOKEN, invoiceId: "i_j_trial" })).status).toBe(403);
  });
});

describe("pages render", () => {
  it("renders the team studio and the client portal without crashing", async () => {
    const { StudioProvider } = await import("@/components/studio/store");
    const { StudioApp } = await import("@/components/studio/studio-app");
    const { PortalApp } = await import("@/components/studio/portal-app");
    const team = renderToStaticMarkup(
      createElement(StudioProvider, { initialNow: now.toISOString() }, createElement(StudioApp, { stripeMode: "off" })),
    );
    expect(team).toContain("Pipeline");
    expect(team).toContain("Send to client");
    const portal = renderToStaticMarkup(
      createElement(StudioProvider, { initialNow: now.toISOString() }, createElement(PortalApp, { clientId: "c_juniper" })),
    );
    expect(portal).toContain("Hi Rosa");
    expect(portal).toContain("Ready for you");
    expect(portal).toContain("Start my trial");
    expect(portal).not.toContain("Okanagan Pedal");
  });
});
