"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Time away after which data is reloaded on return (a Shortcut run takes about this long). */
const AWAY_MS = 5_000;

/**
 * The app stays open in the background on iPhone. When you come back to it, the
 * page's data is fetched again, so values synced by the Shortcut (or saved on
 * another device) in the meantime show up instead of what was on screen before.
 * Unsaved edits aren't touched: the Today editor saves when the app is hidden.
 */
export function RefreshOnReturn() {
  const router = useRouter();

  useEffect(() => {
    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt >= AWAY_MS) router.refresh();
    };
    // Safari may restore the whole page from its back/forward cache instead.
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) router.refresh();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [router]);

  return null;
}
