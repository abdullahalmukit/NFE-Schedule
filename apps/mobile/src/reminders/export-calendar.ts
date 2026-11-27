/**
 * ME-4 calendar export on the phone: the routine from today to the end of the
 * semester as an .ics file in the cache folder, handed to the share sheet
 * (calendar apps, Files, email). Google Calendar imports the saved file.
 */
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import {
  exportUntil,
  fill,
  localIsoDate,
  routineIcs,
  str,
  t,
  type Locale,
  type RoutineLocal,
} from "@nfe/core";

export type ExportResult = "shared" | "noClass" | "none" | "failed";

export function exportRange(local: RoutineLocal, now = new Date()) {
  const today = localIsoDate(now);
  return { from: today, until: exportUntil(today, str(local.semester?.ends_on) || null) };
}

export async function exportCalendar(
  local: RoutineLocal,
  locale: Locale,
  classLabel: string,
): Promise<ExportResult> {
  if (!local.data || !local.viewer) return "noClass";
  const now = new Date();
  const range = exportRange(local, now);
  const { ics, count } = routineIcs({
    data: local.data,
    student: local.viewer,
    names: local.names,
    fromDate: range.from,
    untilDate: range.until,
    calendarName: fill(t(locale, "ics.calName"), { class: classLabel }),
    locale,
    now,
  });
  if (!count) return "none";
  try {
    const file = new File(Paths.cache, "nfe-schedule-routine.ics");
    file.create({ overwrite: true });
    await file.write(ics);
    if (!(await Sharing.isAvailableAsync())) return "failed";
    await Sharing.shareAsync(file.uri, {
      mimeType: "text/calendar",
      UTI: "com.apple.ical.ics",
      dialogTitle: t(locale, "ics.export"),
    });
    return "shared";
  } catch {
    return "failed";
  }
}
