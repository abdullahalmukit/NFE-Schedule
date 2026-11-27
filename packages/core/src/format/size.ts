import type { Locale } from "../i18n";
import { localDigits } from "./time";

/** 2_400_000 → "2.4 MB", 3_100 → "3 KB", 900 → "1 KB" (Settings → Offline data). */
export function formatSize(bytes: number, locale: Locale = "en"): string {
  const text =
    bytes >= 1_000_000
      ? `${(bytes / 1_000_000).toFixed(1)} MB`
      : `${Math.max(1, Math.round(bytes / 1_000))} KB`;
  return localDigits(text, locale);
}
