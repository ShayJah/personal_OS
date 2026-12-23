# Studio and client portals (cobuu)

The cobuu content system inside PersonalOS: one pipeline the team runs, and a portal where each client
sees their pieces, approves them and sends clips to be edited. Every card moves once, on the team side,
and the portal reads the same card, so nobody types a status twice.

Status: **preview with sample clients.** Nothing here is saved to the database, sends email, sends
push notifications or takes real money yet. Each of those is a step below that waits for Sheja's yes.

## Where things are

| Address | Who | What |
| --- | --- | --- |
| `/studio` | The team (signed in) | Pipeline, Inbox, Clients, Creators, Money |
| `/portal/demo` | A client (public link) | The sample café's portal: approvals, coming up, send a clip, results, billing |
| `/api/studio/checkout` | The portal | Starts Stripe checkout for an invoice (test mode), and reads a payment back |
| `/api/studio/stripe-webhook` | Stripe | Checks Stripe's signature on payment events |

Code: `lib/studio/` (types, plans, rules, sample data, Stripe), `components/studio/` (screens),
`tests/studio.test.ts`.

## How it works

**Pipeline.** Script, Shoot, Edit, QA, Your yes, Client, Scheduled, Posted. Creators move cards through
QA; you send each one to the client; only the client can approve, from their portal. A change request
sends the card back to Edit with the client's note.

**Portal.** Each client has a private address, `/portal/<token>`. The token opens exactly one client's
work: their pieces, clips, results, invoices and alerts (`portalView` in `lib/studio/logic.ts` is the only
way the portal reads data, and the tests check it never returns another client's rows). The portal has
its own Home Screen manifest, so "Add to Home Screen" opens the client's page, not PersonalOS.

**How clients get in.** You tap "Send sign-in link" on their client card. They get an email with one link
and no password. The link opens their portal; on a phone they add it to the Home Screen.
In the preview the email is shown, not sent.

**Notifications.** The rules live in one place (`reduce` in `lib/studio/logic.ts`):

| Who | Hears when |
| --- | --- |
| Client | A piece is ready to approve, a piece is posted, an invoice is due |
| Creator | A client sends a clip, a client asks for changes |
| You | A piece needs your yes, a client approves or asks for changes, a client pays or starts a trial |

In the preview they show in the bell list and as toasts, and as a phone or desktop alert on a device where
alerts are turned on (same browser only). Server push to every phone is a go-live step.

**Payments.** The trial is two weeks of the plan, paid up front through Stripe's own checkout page. Plans
are billed every 4 weeks. The amount always comes from the server, never the browser. A live key is
refused unless `STUDIO_ALLOW_LIVE_PAYMENTS=true`. Only Stripe's signed event counts as money received.
Without a key, the portal says checkout isn't switched on and offers a sample of the paid state.

## Pitching with it

1. Open `/portal/demo` on your phone. It's Juniper Coffee Co., a made-up café on Local Starter.
2. Show "Ready for you": play the sample video, tap Approve. Ask for changes on the carousel.
3. Show Coming up, Send us a clip (pick any video from the camera roll), This month, and Plan and billing.
4. In another tab on the same computer, open `/studio`: the approval and the clip show up in the Inbox
   and the pipeline right away.
5. "Start the preview over" at the bottom of `/studio` resets the sample data.

## Going live (each step waits for Sheja's yes)

1. **Save to the database.** Add the studio tables below with a migration. `npm run build` runs
   `prisma migrate deploy`, so first confirm Vercel previews don't share the production `DATABASE_URL`
   (use a Neon branch for previews if they do). Then swap the browser store for server actions.
2. **Sign-in links.** Email magic links for clients (Auth.js email provider or a signed token with a
   7-day expiry), sent with Resend from a verified cobuu domain. Clients never get a PersonalOS account.
3. **Clip uploads.** Private storage (Vercel Blob with private access, or S3), uploaded straight from the
   phone with a signed URL, 2 GB limit, never public.
4. **Push.** Follow `docs/web-push-plan.md`: VAPID keys in Capy, `web-push`, a `PushSubscription` table,
   and the service worker's `push` handler. Email stays the backup.
5. **Stripe.** cobuu's own Stripe account (Sheja opens it). Test keys first:
   `capy add STRIPE_SECRET_KEY` and `capy add STRIPE_WEBHOOK_SECRET` (restricted key with write on
   Checkout Sessions, Customers, Invoices, Products, Prices, Subscriptions). Point a webhook at
   `/api/studio/stripe-webhook`. Live keys only after a full test run and his go-ahead.
6. **Real clients.** Invite a real client only once the steps above are live and Sheja says so.

### Proposed tables

```prisma
model StudioClient {
  id           String   @id @default(cuid())
  businessId   String   // links to Business (cobuu)
  name         String
  plan         String   // starter | lite | core | plus
  status       String   @default("trial")
  portalToken  String   @unique
  contactName  String
  contactEmail String
  color        String?
  stripeCustomerId String?
  createdAt    DateTime @default(now())
}

model StudioPiece {
  id             String    @id @default(cuid())
  clientId       String
  kind           String    // video | carousel
  title          String
  stage          String    @default("script")
  creatorUserId  String?
  postAt         DateTime
  platforms      String[]
  changes        String?
  sentToClientAt DateTime?
  source         String    @default("plan")
  mediaUrl       String?
  createdAt      DateTime  @default(now())
  updatedAt      DateTime  @updatedAt
}

model StudioUpload {
  id        String   @id @default(cuid())
  clientId  String
  blobKey   String
  fileName  String
  sizeBytes Int
  note      String?
  status    String   @default("new")
  pieceId   String?
  createdAt DateTime @default(now())
}

model StudioInvoice {
  id              String   @id @default(cuid())
  clientId        String
  label           String
  amountCents     Int
  dueAt           DateTime
  status          String   @default("due")
  kind            String
  stripeSessionId String?  @unique
  createdAt       DateTime @default(now())
}
```

Studio alerts can reuse the existing `Notification` table for the team; client alerts get their own
`StudioEvent` table keyed by client.
