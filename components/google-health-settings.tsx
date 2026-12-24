"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const ERROR_MESSAGES: Record<string, string> = {
  access_denied: "You declined access, so nothing was connected.",
  invalid_state: "That connection attempt expired or was invalid. Try again.",
  connect_failed: "Couldn't complete the connection. Try again.",
  not_linked: "This Google account isn't linked to Google Health yet. Open the Google Health (Fitbit) app, sign in with this Google account, then connect again.",
  api_disabled: "Google refused the request. In Google Cloud, enable the Google Health API for this project and make sure your account is listed as a test user.",
  reauth: "Google sign-in expired. Connect again to keep syncing.",
};

export function GoogleHealthSettings({
  connected,
  lastSyncLabel,
  lastError,
  notice,
}: {
  connected: boolean;
  lastSyncLabel: string | null;
  lastError: string | null;
  notice?: { type: "connected" | "error"; message?: string };
}) {
  const [isConnected, setIsConnected] = useState(connected);
  const [busy, setBusy] = useState<"sync" | "disconnect" | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const syncNow = async () => {
    setBusy("sync");
    setMessage(null);
    try {
      const res = await fetch("/api/integrations/google-health/sync", { method: "POST" });
      const body = (await res.json()) as { rows?: number; error?: string };
      if (!res.ok) setMessage(ERROR_MESSAGES[body.error ?? ""] ?? "Sync failed. Try again.");
      else setMessage(`Synced ${body.rows ?? 0} readings. Reload Fitness to see them.`);
    } catch {
      setMessage("Sync failed. Check your connection and try again.");
    } finally {
      setBusy(null);
    }
  };

  const disconnect = async () => {
    if (!confirm("Disconnect Fitbit Air? Synced data stays in Amahoro but stops updating.")) return;
    setBusy("disconnect");
    try {
      const res = await fetch("/api/integrations/google-health/disconnect", { method: "POST" });
      if (!res.ok) throw new Error();
      setIsConnected(false);
    } catch {
      setMessage("Couldn't disconnect. Try again.");
    } finally {
      setBusy(null);
    }
  };

  const needsReconnect = isConnected && lastError === "reauth";

  return (
    <Card className="space-y-3">
      <div>
        <p className="eyebrow">Integrations</p>
        <h2 className="mt-1 font-serif text-lg">Fitbit Air</h2>
        <p className="mt-1 text-sm text-muted">
          Amahoro collects your sleep, steps, heart rate, HRV and runs from Google Health to power the Fitness page and your dashboard.
          Read-only: it never writes to your health data.
        </p>
      </div>

      {notice?.type === "connected" && (
        <p className="rounded-lg bg-success-soft px-3 py-2 text-sm text-success">Connected. Your first sync has run, so open Fitness to see your data.</p>
      )}
      {notice?.type === "error" && (
        <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
          {ERROR_MESSAGES[notice.message ?? ""] ?? "Something went wrong connecting Fitbit Air."}
        </p>
      )}
      {isConnected && lastError && lastError !== "reauth" && (
        <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">{ERROR_MESSAGES[lastError] ?? "The last sync failed."}</p>
      )}
      {message && <p className="rounded-lg bg-surface-sunken px-3 py-2 text-sm text-muted">{message}</p>}

      {isConnected && !needsReconnect ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-success">● Connected{lastSyncLabel ? ` · synced ${lastSyncLabel}` : ""}</span>
          <Button type="button" variant="outline" size="sm" onClick={syncNow} disabled={busy !== null}>
            {busy === "sync" ? "Syncing..." : "Sync now"}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={disconnect} disabled={busy !== null}>
            {busy === "disconnect" ? "Disconnecting..." : "Disconnect"}
          </Button>
        </div>
      ) : (
        <div className="space-y-2">
          {needsReconnect && <p className="text-sm text-danger">{ERROR_MESSAGES.reauth}</p>}
          <a
            href="/api/integrations/google-health/connect"
            className="inline-flex items-center justify-center rounded-lg bg-foreground px-4 py-2 text-sm font-medium text-background transition hover:opacity-90"
          >
            {needsReconnect ? "Reconnect Fitbit Air" : "Connect Fitbit Air"}
          </a>
        </div>
      )}
    </Card>
  );
}
