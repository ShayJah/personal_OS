import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Stripe for the studio, called over its REST API so the app needs no extra package.
 * Test mode only until cobuu has its own Stripe account and Sheja says payments go live:
 * a live key is refused unless STUDIO_ALLOW_LIVE_PAYMENTS is "true".
 */

export type KeyMode = "off" | "test" | "live";

export function keyMode(key = process.env.STRIPE_SECRET_KEY): KeyMode {
  if (!key) return "off";
  if (/^(sk|rk)_test_/.test(key)) return "test";
  if (/^(sk|rk)_live_/.test(key)) return "live";
  return "off";
}

/** Whether checkout may run with the key that's set. Live needs an explicit switch. */
export function checkoutAllowed(mode: KeyMode, allowLive = process.env.STUDIO_ALLOW_LIVE_PAYMENTS === "true") {
  return mode === "test" || (mode === "live" && allowLive);
}

export interface CheckoutInput {
  amountCents: number;
  productName: string;
  email?: string;
  token: string;
  invoiceId: string;
  origin: string;
}

/**
 * The form Stripe's Checkout Sessions endpoint takes. No payment_method_types: payment methods are
 * chosen in the Stripe Dashboard (cards, and Canadian bank debit once it's turned on there).
 */
export function checkoutForm(input: CheckoutInput) {
  const portal = `${input.origin}/portal/${encodeURIComponent(input.token)}`;
  const form = new URLSearchParams({
    mode: "payment",
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "cad",
    "line_items[0][price_data][unit_amount]": String(input.amountCents),
    "line_items[0][price_data][product_data][name]": input.productName,
    customer_creation: "always",
    "invoice_creation[enabled]": "true",
    "metadata[portal_token]": input.token,
    "metadata[invoice_id]": input.invoiceId,
    "payment_intent_data[metadata][invoice_id]": input.invoiceId,
    success_url: `${portal}?paid={CHECKOUT_SESSION_ID}#billing`,
    cancel_url: `${portal}#billing`,
  });
  if (input.email) form.set("customer_email", input.email);
  return form;
}

async function stripeFetch(path: string, init: { method: "GET" | "POST"; body?: URLSearchParams }) {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: init.method,
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: init.body,
    cache: "no-store",
  });
  const json = (await res.json()) as Record<string, unknown>;
  if (!res.ok) {
    const message = (json.error as { message?: string } | undefined)?.message ?? `Stripe answered ${res.status}`;
    throw new Error(message);
  }
  return json;
}

export async function createCheckout(input: CheckoutInput) {
  const session = await stripeFetch("checkout/sessions", { method: "POST", body: checkoutForm(input) });
  return { id: String(session.id), url: String(session.url) };
}

/** Read a session back after the client returns, so the portal shows what Stripe says, not what the page hopes. */
export async function readCheckout(sessionId: string) {
  const session = await stripeFetch(`checkout/sessions/${encodeURIComponent(sessionId)}`, { method: "GET" });
  const metadata = (session.metadata ?? {}) as Record<string, string>;
  return {
    paid: session.payment_status === "paid",
    status: String(session.payment_status),
    token: metadata.portal_token ?? null,
    invoiceId: metadata.invoice_id ?? null,
  };
}

/**
 * Check the Stripe-Signature header: t=<unix seconds>,v1=<hex HMAC-SHA256 of "t.payload">.
 * Events older than five minutes are refused so a copied request can't be replayed later.
 */
export function verifyWebhook(payload: string, header: string | null, secret: string, nowMs = Date.now()) {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(
    header.split(",").map((kv) => {
      const i = kv.indexOf("=");
      return [kv.slice(0, i).trim(), kv.slice(i + 1).trim()];
    }),
  );
  const signatures = header
    .split(",")
    .filter((kv) => kv.trim().startsWith("v1="))
    .map((kv) => kv.trim().slice(3));
  const t = Number(parts.t);
  if (!Number.isFinite(t) || Math.abs(nowMs / 1000 - t) > 300 || signatures.length === 0) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex"));
  return signatures.some((sig) => {
    const given = Buffer.from(sig);
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}
