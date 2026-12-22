import { NextResponse } from "next/server";
import { clientByToken, seedDemo } from "@/lib/studio/demo";
import { checkoutAllowed, createCheckout, keyMode, readCheckout } from "@/lib/studio/stripe";

/**
 * Checkout for a client's invoice, opened from their portal.
 * POST { token, invoiceId } -> { url } for Stripe's own checkout page, or { configured: false } when no test key is set.
 * GET ?session_id=... -> what Stripe says about that payment, for the portal to show when the client comes back.
 * The amount always comes from the server's copy of the invoice, never from the browser.
 */

export async function POST(request: Request) {
  let body: { token?: unknown; invoiceId?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send JSON with token and invoiceId." }, { status: 400 });
  }
  const token = typeof body.token === "string" ? body.token : "";
  const invoiceId = typeof body.invoiceId === "string" ? body.invoiceId : "";
  const client = clientByToken(token);
  if (!client) return NextResponse.json({ error: "Portal not found." }, { status: 404 });

  const invoice = seedDemo(new Date()).invoices.find((i) => i.id === invoiceId && i.clientId === client.id);
  if (!invoice || invoice.status === "paid") {
    return NextResponse.json({ error: "There's nothing to pay on that invoice." }, { status: 404 });
  }

  const mode = keyMode();
  if (mode === "off") return NextResponse.json({ configured: false, mode });
  if (!checkoutAllowed(mode)) {
    return NextResponse.json({ error: "Live payments are switched off for the studio." }, { status: 403 });
  }

  try {
    const origin = new URL(request.url).origin;
    const session = await createCheckout({
      amountCents: invoice.amountCents,
      productName: `cobuu: ${invoice.label}`,
      email: client.contactEmail.endsWith("@example.com") ? undefined : client.contactEmail,
      token: client.token,
      invoiceId: invoice.id,
      origin,
    });
    return NextResponse.json({ configured: true, mode, url: session.url });
  } catch (error) {
    console.error("[studio/checkout]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Stripe couldn't start the checkout. Try again in a minute." }, { status: 502 });
  }
}

export async function GET(request: Request) {
  const sessionId = new URL(request.url).searchParams.get("session_id") ?? "";
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)) {
    return NextResponse.json({ error: "That isn't a checkout session." }, { status: 400 });
  }
  if (!checkoutAllowed(keyMode())) return NextResponse.json({ configured: false });
  try {
    const result = await readCheckout(sessionId);
    return NextResponse.json({ configured: true, ...result });
  } catch (error) {
    console.error("[studio/checkout]", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Couldn't reach Stripe." }, { status: 502 });
  }
}
