/** Settings → Theme on the web (ME-8): kept in a cookie so the server renders the right colours. */
export type WebTheme = "system" | "dark" | "light";

export const THEME_COOKIE = "nfe-theme";

/** Reads the choice in the browser. */
export function readTheme(): WebTheme {
  const m = document.cookie.match(new RegExp(`(?:^|; )${THEME_COOKIE}=(dark|light)`));
  return (m?.[1] as WebTheme | undefined) ?? "system";
}

/** Saves the choice and applies it at once. */
export function saveTheme(theme: WebTheme): void {
  if (theme === "system") {
    document.cookie = `${THEME_COOKIE}=; path=/; max-age=0; samesite=lax`;
    document.documentElement.removeAttribute("data-theme");
  } else {
    document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.setAttribute("data-theme", theme);
  }
}
