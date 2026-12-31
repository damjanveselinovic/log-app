"use client";

import { useLayoutEffect } from "react";
import { applyTheme, readThemeCookie } from "@/lib/theme";

/**
 * The inline <head> script sets the theme before paint. In development, React's
 * Strict Mode remount resets <html> attributes, so re-apply once here
 * (a no-op in production).
 */
export function ThemeSync() {
  useLayoutEffect(() => {
    applyTheme(readThemeCookie(), { persist: false });
  }, []);
  return null;
}
