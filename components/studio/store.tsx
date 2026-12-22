"use client";

import { createContext, useCallback, useContext, useEffect, useReducer, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { reduce } from "@/lib/studio/logic";
import { seedDemo } from "@/lib/studio/demo";
import type { Audience, StudioAction, StudioEvent, StudioState } from "@/lib/studio/types";

/**
 * The preview keeps the studio in this browser: the team page and the client portal share it, and two
 * tabs stay in step, so approving in the portal shows up on the pipeline at once. Moving it to the
 * database is the "Going live" step in docs/studio.md.
 */
const KEY = "cobuu-studio-demo-v1";

type ActionInput = StudioAction extends infer A ? (A extends { at: string } ? Omit<A, "at"> : A) : never;

interface StudioContext {
  state: StudioState;
  /** The clock the page renders against. Fixed on the server render, live after that. */
  now: Date;
  act: (action: ActionInput) => void;
  reset: () => void;
}

const Ctx = createContext<StudioContext | null>(null);

function load(): StudioState | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StudioState;
    return parsed?.version === 1 && Array.isArray(parsed.pieces) ? parsed : null;
  } catch {
    return null;
  }
}

export function StudioProvider({ initialNow, children }: { initialNow: string; children?: ReactNode }) {
  const [state, dispatch] = useReducer(reduce, initialNow, (iso) => seedDemo(new Date(iso)));
  const [now, setNow] = useState(() => new Date(initialNow));
  const hydrated = useRef(false);
  const fromOtherTab = useRef(false);

  useEffect(() => {
    const saved = load();
    if (saved) dispatch({ type: "replace", state: saved });
    hydrated.current = true;
    const first = window.setTimeout(() => setNow(new Date()), 0);
    const tick = window.setInterval(() => setNow(new Date()), 60_000);
    const onStorage = (e: StorageEvent) => {
      if (e.key !== KEY || !e.newValue) return;
      try {
        fromOtherTab.current = true;
        dispatch({ type: "replace", state: JSON.parse(e.newValue) as StudioState });
      } catch {
        /* ignore a half-written value */
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(tick);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    if (fromOtherTab.current) {
      fromOtherTab.current = false;
      return;
    }
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* private mode or full storage: the preview still works for this visit */
    }
  }, [state]);

  const act = useCallback((action: ActionInput) => {
    dispatch({ ...action, at: new Date().toISOString() } as StudioAction);
  }, []);

  const reset = useCallback(() => {
    dispatch({ type: "replace", state: seedDemo(new Date()) });
  }, []);

  return <Ctx.Provider value={{ state, now, act, reset }}>{children}</Ctx.Provider>;
}

export function useStudio() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useStudio needs a StudioProvider");
  return ctx;
}

/**
 * New alerts for one audience, as they arrive after the page has loaded. Each shows as a toast, and on a
 * device where alerts are turned on, as a system notification too.
 */
export function useArrivals(audience: Audience, clientId?: string) {
  const { state } = useStudio();
  const seen = useRef<Set<string> | null>(null);
  const [toasts, setToasts] = useState<StudioEvent[]>([]);

  useEffect(() => {
    const mine = state.events.filter((e) => e.audience === audience && (!clientId || e.clientId === clientId));
    if (seen.current === null) {
      // Wait for the saved state to load before deciding what counts as new.
      const timer = window.setTimeout(() => {
        seen.current = new Set(mine.map((e) => e.id));
      }, 400);
      return () => window.clearTimeout(timer);
    }
    const fresh = mine.filter((e) => !seen.current!.has(e.id) && !e.read);
    if (fresh.length === 0) return;
    for (const e of fresh) seen.current.add(e.id);
    setToasts((t) => [...fresh, ...t].slice(0, 3));
    void showSystemAlerts(fresh);
    const timer = window.setTimeout(() => setToasts((t) => t.filter((x) => !fresh.includes(x))), 6000);
    return () => window.clearTimeout(timer);
  }, [state.events, audience, clientId]);

  return { toasts, dismiss: (id: string) => setToasts((t) => t.filter((x) => x.id !== id)) };
}

async function showSystemAlerts(events: StudioEvent[]) {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  if (document.visibilityState === "visible" && document.hasFocus()) return; // the toast is enough
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    for (const e of events) {
      const options = { body: e.body, tag: e.id, icon: "/icons/icon-192.png", badge: "/icons/icon-192.png" };
      if (reg) await reg.showNotification(e.title, options);
      else new Notification(e.title, options);
    }
  } catch {
    /* alerts are a nicety; the in-app list still has them */
  }
}

/** Ask for alert permission. Must run from a tap: iPhone only asks once the portal is on the Home Screen. */
const permissionListeners = new Set<() => void>();
const subscribePermission = (fn: () => void) => {
  permissionListeners.add(fn);
  return () => permissionListeners.delete(fn);
};
const readPermission = (): NotificationPermission | "unsupported" =>
  typeof Notification === "undefined" ? "unsupported" : Notification.permission;

export function useAlertPermission() {
  const permission = useSyncExternalStore(subscribePermission, readPermission, () => "default" as const);
  const ask = useCallback(async () => {
    if (typeof Notification === "undefined") return;
    const result = await Notification.requestPermission();
    permissionListeners.forEach((fn) => fn());
    if (result === "granted") {
      const reg = await navigator.serviceWorker?.getRegistration();
      const options = { body: "You'll hear here when something needs you.", icon: "/icons/icon-192.png" };
      if (reg) await reg.showNotification("Alerts are on", options);
      else new Notification("Alerts are on", options);
    }
  }, []);
  return { permission, ask };
}
