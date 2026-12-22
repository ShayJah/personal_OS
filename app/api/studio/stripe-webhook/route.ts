import { NextResponse } from "next/server";
import { verifyWebhook } from "@/lib/studio/stripe";

/**
 * Stripe tells the studio about payments here. Only a signed event counts as money received:
 * the thank-you page never marks anything paid on its own.
 *
 * For now this checks the signature and acknowledges the event. Writing payments to the database
 * comes with the studio's database tables (docs/studio.md, "Going live"), which wait for Sheja's yes.
 */
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET ?? "";
  if (!secret) return NextResponse.json({ error: "Webhook secret isn't set." }, { status: 503 });

  const payload = await request.text();
  if (!verifyWebhook(payload, request.headers.get("stripe-signature"), secret)) {
    return NextResponse.json({ error: "Signature check failed." }, { status: 400 });
  }

  const event = JSON.parse(payload) as { id: string; type: string; data?: { object?: { metadata?: Record<string, string> } } };
  const invoiceId = event.data?.object?.metadata?.invoice_id;
  console.info(`[studio/stripe] ${event.type} ${event.id}${invoiceId ? ` invoice ${invoiceId}` : ""}`);
  return NextResponse.json({ received: true, type: event.type });
}
