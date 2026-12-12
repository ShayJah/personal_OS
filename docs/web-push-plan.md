# Phone notifications for PersonalOS (plan)

Status: plan only. Nothing here is built, installed or deployed yet.

## Why it can work

The app already has most of what web push needs:

- `app/manifest.ts` sets `display: "standalone"`, so it opens like an app from the Home Screen.
- `public/sw.js` is a service worker that's already registered on every page.
- The `Notification` table already stores in-app alerts (the daily brief and morning outreach write to it).
- Vercel crons already run the daily brief, syncs and the home digest.

On iPhone, web push works only once the app is added to the Home Screen (iOS 16.4 or later), and the
permission prompt must come from a tap. Android and desktop Chrome work in the browser too.

## Smallest setup

1. **Keys:** generate one VAPID key pair locally (`npx web-push generate-vapid-keys`) and store
   `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` as secrets with Capy. No sign-up: Apple's
   and Google's push services are free and need no account.
2. **Package:** add `web-push` (free, open source) for signing and sending.
3. **Table:** a `PushSubscription` model (`userId`, unique `endpoint`, `p256dh`, `auth`, `userAgent`,
   `createdAt`). This needs a database migration.
4. **Turn on:** a "Turn on notifications" button in Settings that asks for permission on tap,
   subscribes with the public key and saves it through `POST /api/push/subscribe`. A "Send a test" button
   next to it.
5. **Service worker:** a `push` handler that shows the notification, and a `notificationclick` handler that
   opens the right page (for example `/dashboard#agents`).
6. **Send:** `lib/push.ts` with `sendPush(userId, { title, body, url })`, called next to every
   `prisma.notification.create`, so in-app alerts also reach the phone. Subscriptions that come back
   404 or 410 get deleted.

## What would notify (first pass)

| When | From |
| --- | --- |
| The daily brief is ready | existing daily-brief cron |
| Outreach drafts are waiting for review | existing morning-outreach run |
| An agent row is waiting on you | a check added to the existing sheet-sync cron |
| Morning nudge if tasks are overdue | existing daily-brief cron |

Quiet hours and an on/off switch per kind live in Settings.

## Limits to know

- Reminders a few minutes before an event need a cron that runs often. Vercel's free plan runs crons
  once a day, so that part needs a paid plan or an outside scheduler. The list above works with the
  daily crons that already exist.
- Turning this on needs: the package added, the migration run on the production database, the secrets
  stored, and a deploy. Each of those waits for Sheja's go-ahead.
