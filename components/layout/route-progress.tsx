"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * A thin caramel bar across the top while the next page loads, so a tap always shows it landed.
 * It starts when you follow a link to another page and finishes when that page arrives.
 */
export function RouteProgress() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");
  const [run, setRun] = useState(0);
  const here = `${pathname}?${search.toString()}`;
  const [shown, setShown] = useState(here);

  // The new page has arrived: finish the bar. Done during render, so there's no extra pass.
  if (shown !== here) {
    setShown(here);
    if (state === "loading") setState("done");
  }

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      setRun((n) => n + 1);
      setState("loading");
    };
    // Capture phase, so this runs before a Next link handles the click and marks it as handled.
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return <div key={run} aria-hidden="true" className="route-bar" data-state={state} />;
}
