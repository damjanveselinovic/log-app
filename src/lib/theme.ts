export type Theme = "dark" | "light";

export const THEME_COOKIE = "theme";
export const DEFAULT_THEME: Theme = "dark";

/** Browser chrome color per theme. Keep in sync with --bg in src/styles/tokens.css. */
export const THEME_COLORS: Record<Theme, string> = {
  dark: "#000000",
  light: "#f2f2f7",
};

/**
 * Runs in <head> before first paint: applies the saved theme so there is no flash.
 * Kept tiny and dependency-free on purpose.
 */
export const themeScript = `(function(){try{var m=document.cookie.match(/(?:^|; )${THEME_COOKIE}=(dark|light)/);var t=m?m[1]:"${DEFAULT_THEME}";document.documentElement.setAttribute("data-theme",t);var c=document.querySelector('meta[name="theme-color"]');if(c)c.setAttribute("content",t==="light"?"${THEME_COLORS.light}":"${THEME_COLORS.dark}")}catch(e){}})()`;

export function readThemeCookie(): Theme {
  const match = document.cookie.match(new RegExp(`(?:^|; )${THEME_COOKIE}=(dark|light)`));
  return (match?.[1] as Theme | undefined) ?? DEFAULT_THEME;
}

export function applyTheme(theme: Theme, { persist = true } = {}): void {
  document.documentElement.setAttribute("data-theme", theme);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLORS[theme]);
  if (persist) {
    document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; SameSite=Lax`;
  }
}
