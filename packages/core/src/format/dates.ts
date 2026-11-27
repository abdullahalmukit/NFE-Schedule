/** Date lines in the user's language, with the admin's day names (Home, Routine). */
import { fill, t, type Locale, type MessageKey } from "../i18n";
import { dayIndexOfDate } from "../routine/exceptions";
import { localDigits } from "./time";

/** "Saturday, 7 November" with the admin's day names. */
export function dateLine(iso: string, locale: Locale, dayNames: readonly string[]): string {
  const [, m, d] = iso.split("-").map(Number);
  return fill(t(locale, "home.dateLine"), {
    day: dayNames[dayIndexOfDate(iso)] ?? "",
    date: localDigits(d!, locale),
    month: t(locale, `month.${m}` as MessageKey),
  });
}

/** "Sun, 29 Nov". */
export function shortDate(iso: string, locale: Locale): string {
  const [, m, d] = iso.split("-").map(Number);
  return fill(t(locale, "home.dateLine"), {
    day: t(locale, `dayShort.${dayIndexOfDate(iso)}` as MessageKey),
    date: localDigits(d!, locale),
    month: t(locale, `monthShort.${m}` as MessageKey),
  });
}
