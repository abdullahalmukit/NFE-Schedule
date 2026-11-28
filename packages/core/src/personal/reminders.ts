/**
 * Class reminders (NT-4) and calendar export (ME-4). Both are built from the
 * computed routine (`routineFor`), so posted class changes, makeup classes,
 * holidays and exam weeks are followed; cancelled classes are left out.
 */
import { formatTime, localDigits } from "../format/time";
import { fill, t, type Locale, type MessageKey } from "../i18n";
import { routineFor, type RoutineData, type RoutineEntry, type Student } from "../routine/compute";
import { addDays } from "../routine/home";
import type { Names } from "../routine/local";
import type { SettingValue } from "../settings/schema";

export type ReminderSetting = SettingValue<"reminders">;

/** The choices on the settings screen: Off (0) first, then the admin's minutes, ascending. */
export function reminderChoices(setting: ReminderSetting): number[] {
  return [0, ...[...setting.options_minutes].sort((a, b) => a - b)];
}

/**
 * The minutes in use: the user's saved choice ("off" or minutes) while the
 * admin still offers it, otherwise the admin's default (0 = off).
 */
export function reminderMinutes(
  saved: string | null | undefined,
  setting: ReminderSetting,
): number {
  if (saved === "off") return 0;
  const n = Number(saved);
  if (saved && Number.isInteger(n) && setting.options_minutes.includes(n)) return n;
  return setting.default_minutes;
}

export interface ClassOccurrence {
  /** Stable per class and date: `<entry key>@<date>`. */
  id: string;
  date: string;
  entry: RoutineEntry;
}

/** Classes that take place from `fromDate` for `days` days (cancelled ones left out). */
export function classesBetween(
  data: RoutineData,
  student: Student,
  fromDate: string,
  days: number,
): ClassOccurrence[] {
  const out: ClassOccurrence[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(fromDate, i);
    for (const entry of routineFor(data, student, date).entries) {
      if (entry.status === "cancelled") continue;
      out.push({ id: `${entry.key}@${date}`, date, entry });
    }
  }
  return out;
}

/** "2026-11-28" + "08:20" in the department's time zone → the instant. */
export function classInstant(date: string, time: string, utcOffsetMinutes: number): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [h, min] = time.split(":").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!, h!, min!) - utcOffsetMinutes * 60_000);
}

/** Bangladesh Standard Time (UTC+6, no daylight saving): the department's clock. */
export const DEPARTMENT_UTC_OFFSET = 6 * 60;

export interface Reminder {
  /** Notification identifier: `reminder:<class>@<date>`. */
  id: string;
  at: Date;
  title: string;
  /** Short line next to the app name (Android) / under the title (iOS): "09:50 – 11:20". */
  subtitle: string;
  /** One fact per line (time, room, teacher, course), so the expanded notification reads like a card. */
  body: string;
  /** The class date; tapping the reminder opens that day's routine. */
  date: string;
}

export const REMINDER_PREFIX = "reminder:";

/**
 * NT-4: one reminder `minutes` before each class in the next `days` days that
 * is still ahead of `now`. Texts in the reader's language.
 */
export function upcomingReminders(opts: {
  data: RoutineData;
  student: Student;
  names: Names;
  now: Date;
  today: string;
  minutes: number;
  locale: Locale;
  days?: number;
  utcOffsetMinutes?: number;
}): Reminder[] {
  if (opts.minutes <= 0) return [];
  const offset = opts.utcOffsetMinutes ?? DEPARTMENT_UTC_OFFSET;
  const out: Reminder[] = [];
  for (const c of classesBetween(opts.data, opts.student, opts.today, opts.days ?? 7)) {
    const start = classInstant(c.date, c.entry.start, offset);
    const at = new Date(start.getTime() - opts.minutes * 60_000);
    if (at.getTime() <= opts.now.getTime()) continue;
    out.push({
      id: `${REMINDER_PREFIX}${c.id}`,
      at,
      title: fill(t(opts.locale, "rem.title"), {
        course: classLabel(c.entry, opts.names),
        min: localDigits(opts.minutes, opts.locale),
      }),
      subtitle: timeRange(c.entry, opts.locale),
      body: reminderBody(c.entry, opts.names, opts.locale),
      date: c.date,
    });
  }
  return out;
}

/**
 * One class for the phone's own class notification (Android): a card
 * `remindAt` before the start ("upcoming", with a countdown), the same card
 * live with a progress bar while the class runs, gone at the end.
 */
export interface ClassAlert {
  /** Stable per class and date: `<entry key>@<date>`. */
  id: string;
  /** Course code and title. */
  course: string;
  /** "01:00 – 02:30 · Room 712B · TBH": what fits on one line under the title. */
  meta: string;
  startMs: number;
  endMs: number;
  /** When the "upcoming" card appears; null = only the live card. */
  remindMs: number | null;
  /** The class date; tapping opens that day's routine. */
  date: string;
}

/**
 * Classes in the next `days` days that have not ended at `now`, with the
 * reminder time `minutes` before each start (0 = no upcoming card).
 */
export function classAlerts(opts: {
  data: RoutineData;
  student: Student;
  names: Names;
  now: Date;
  today: string;
  minutes: number;
  locale: Locale;
  days?: number;
  utcOffsetMinutes?: number;
}): ClassAlert[] {
  const offset = opts.utcOffsetMinutes ?? DEPARTMENT_UTC_OFFSET;
  const out: ClassAlert[] = [];
  for (const c of classesBetween(opts.data, opts.student, opts.today, opts.days ?? 7)) {
    const startMs = classInstant(c.date, c.entry.start, offset).getTime();
    const endMs = classInstant(c.date, c.entry.end, offset).getTime();
    if (endMs <= opts.now.getTime() || endMs <= startMs) continue;
    const room = opts.names.room(c.entry.roomId);
    out.push({
      id: c.id,
      course: classLabel(c.entry, opts.names),
      meta: [
        timeRange(c.entry, opts.locale),
        room ? fill(t(opts.locale, "rem.alert.room"), { v: room }) : "",
        opts.names.teacherInitial(c.entry.facultyId),
      ]
        .filter(Boolean)
        .join(" · "),
      startMs,
      endMs,
      remindMs: opts.minutes > 0 ? startMs - opts.minutes * 60_000 : null,
      date: c.date,
    });
  }
  return out;
}

function timeRange(entry: RoutineEntry, locale: Locale): string {
  return `${formatTime(entry.start, "file", locale)} – ${formatTime(entry.end, "file", locale)}`;
}

/** Time, room, teacher and course on their own lines; empty facts are left out. */
function reminderBody(entry: RoutineEntry, names: Names, locale: Locale): string {
  const line = (key: MessageKey, v: string) => (v ? fill(t(locale, key), { v }) : "");
  const initial = names.teacherInitial(entry.facultyId);
  const fullName = names.teacher(entry.facultyId)?.full_name;
  const teacher = [initial, typeof fullName === "string" ? fullName : ""]
    .filter(Boolean)
    .join(" · ");
  const type = names.course(entry.courseId)?.type;
  const typeKey = `course.type.${String(type)}`;
  const course = [
    names.courseCode(entry.courseId),
    typeof type === "string" && type ? t(locale, typeKey as MessageKey) : "",
    entry.labGroupId
      ? fill(t(locale, "onb.labShort"), { g: names.labGroup(entry.labGroupId) })
      : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return [
    line("rem.line.time", timeRange(entry, locale)),
    line("rem.line.room", names.room(entry.roomId)),
    line("rem.line.teacher", teacher),
    line("rem.line.course", course),
  ]
    .filter(Boolean)
    .join("\n");
}

function classLabel(entry: RoutineEntry, names: Names): string {
  const code = names.courseCode(entry.courseId);
  const title = names.courseTitle(entry.courseId);
  return title && title !== code ? `${code} ${title}` : code || title;
}

// ---------------------------------------------------------------- .ics (RFC 5545)

function icsText(v: string): string {
  return v
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** UTF-8 length of a string (Bangla letters take 3 bytes). */
function utf8Length(v: string): number {
  let n = 0;
  for (const ch of v) {
    const c = ch.codePointAt(0)!;
    n += c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
  }
  return n;
}

/** Lines longer than 75 octets continue on the next line after a space. */
function fold(line: string): string {
  if (utf8Length(line) <= 75) return line;
  const parts: string[] = [];
  let cur = "";
  for (const ch of line) {
    if (utf8Length(cur + ch) > (parts.length ? 74 : 75)) {
      parts.push(cur);
      cur = "";
    }
    cur += ch;
  }
  parts.push(cur);
  return parts.join("\r\n ");
}

function icsStamp(d: Date): string {
  return d
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

/** Days from `fromDate` to `untilDate` inclusive (at least 1, at most `max`). */
export function daysBetween(fromDate: string, untilDate: string, max = 200): number {
  const ms = Date.parse(`${untilDate}T00:00:00Z`) - Date.parse(`${fromDate}T00:00:00Z`);
  return Math.max(1, Math.min(max, Math.floor(ms / 86_400_000) + 1));
}

/**
 * ME-4: the student's classes from `fromDate` to `untilDate` as one event per
 * class (times in UTC, so every calendar app places them right). UIDs are
 * stable per class and date, so importing again updates instead of doubling
 * in apps that honour UIDs.
 */
export function routineIcs(opts: {
  data: RoutineData;
  student: Student;
  names: Names;
  fromDate: string;
  untilDate: string;
  calendarName: string;
  locale: Locale;
  now: Date;
  utcOffsetMinutes?: number;
}): { ics: string; count: number } {
  const offset = opts.utcOffsetMinutes ?? DEPARTMENT_UTC_OFFSET;
  const classes = classesBetween(
    opts.data,
    opts.student,
    opts.fromDate,
    daysBetween(opts.fromDate, opts.untilDate),
  );
  const tr = (k: Parameters<typeof t>[1]) => t(opts.locale, k);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//NFE Schedule//Routine//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${icsText(opts.calendarName)}`,
  ];
  const stamp = icsStamp(opts.now);
  for (const c of classes) {
    const e = c.entry;
    const details = [
      e.facultyId && opts.names.teacherInitial(e.facultyId)
        ? fill(tr("ics.teacher"), { t: opts.names.teacherInitial(e.facultyId) })
        : "",
      opts.names.section(e.sectionId)
        ? fill(tr("ics.section"), {
            s: e.labGroupId
              ? `${opts.names.section(e.sectionId)} · ${opts.names.labGroup(e.labGroupId)}`
              : opts.names.section(e.sectionId),
          })
        : "",
      e.status === "makeup" ? tr("ics.makeup") : "",
      e.status === "moved_here" ? tr("ics.moved") : "",
      e.status === "room_changed" ? tr("ics.roomChanged") : "",
      e.note ?? "",
    ].filter(Boolean);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${icsText(c.id)}@nfe-schedule`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${icsStamp(classInstant(c.date, e.start, offset))}`,
      `DTEND:${icsStamp(classInstant(c.date, e.end, offset))}`,
      `SUMMARY:${icsText(classLabel(e, opts.names))}`,
    );
    const room = opts.names.room(e.roomId);
    if (room) lines.push(`LOCATION:${icsText(room)}`);
    if (details.length) lines.push(`DESCRIPTION:${icsText(details.join("\n"))}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return { ics: lines.map(fold).join("\r\n") + "\r\n", count: classes.length };
}

/** Last day of the export: the semester's end, else `fallbackDays` from today. */
export function exportUntil(
  today: string,
  semesterEndsOn: string | null | undefined,
  fallbackDays = 120,
): string {
  if (semesterEndsOn && semesterEndsOn >= today) return semesterEndsOn;
  return addDays(today, fallbackDays - 1);
}

/** Google Calendar's import page (Settings → Import & export). */
export const GOOGLE_CALENDAR_IMPORT_URL = "https://calendar.google.com/calendar/r/settings/export";
