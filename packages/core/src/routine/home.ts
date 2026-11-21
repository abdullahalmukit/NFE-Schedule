/**
 * Student Home (HOME-1): whether there are classes today, the next class,
 * the day list (rest of today, or the next day with classes), upcoming exams
 * and deadlines, and the "new version is live" banner (RT-8). Pure, from
 * local rows, so the phone and the PWA show the same thing.
 */
import {
  routineFor,
  versionInEffectFor,
  type DayRoutine,
  type RoutineData,
  type RoutineEntry,
  type Student,
  type VersionRowLite,
} from "./compute";
import { toMinutes } from "../format/time";

/** `event_kind` values listed under Exams; the rest are Deadlines (Academics uses the same split). */
export const EXAM_KINDS = ["quiz", "lab_exam", "mid", "final", "presentation"] as const;
export const DEADLINE_KINDS = ["assignment", "other"] as const;
export type EventKind = (typeof EXAM_KINDS)[number] | (typeof DEADLINE_KINDS)[number];

export interface AcademicEventRow {
  id: string;
  section_id: string;
  lab_group_id: string | null;
  course_id: string | null;
  kind: EventKind;
  title: string;
  date: string;
  start_time: string | null;
  end_time: string | null;
  in_class_time: boolean;
  room_id: string | null;
  deleted_at?: string | null;
}

/** Device-local calendar date as "YYYY-MM-DD" (not UTC: 00:30 in Dhaka is already the next day). */
export function localIsoDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Device-local time as "HH:MM". */
export function localTime(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** "2026-11-30" + 2 → "2026-12-02". */
export function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + n)).toISOString().slice(0, 10);
}

export interface NextClass {
  date: string;
  entry: RoutineEntry;
  /** "now" while the class is running. */
  when: "now" | "today" | "tomorrow" | "later";
}

export interface HomeView {
  today: DayRoutine;
  /** At least one class today that is not cancelled. */
  hasClassesToday: boolean;
  next: NextClass | null;
  /** Classes still to come today (cancelled ones included, to show them), or the next day with classes. */
  list: { date: string; isToday: boolean; entries: RoutineEntry[] } | null;
  exams: AcademicEventRow[];
  deadlines: AcademicEventRow[];
}

export interface HomeOptions {
  /** How far ahead to look for the next class and for exams / deadlines. */
  lookaheadDays?: number;
}

const held = (e: RoutineEntry) => e.status !== "cancelled";

function forStudent(e: AcademicEventRow, s: Student): boolean {
  const own = e.section_id === s.sectionId && (!e.lab_group_id || e.lab_group_id === s.labGroupId);
  if (own) return true;
  return (s.extra ?? []).some(
    (x) =>
      x.section_id === e.section_id &&
      (!e.course_id || x.course_id === e.course_id) &&
      (!e.lab_group_id || !x.lab_group_id || x.lab_group_id === e.lab_group_id),
  );
}

export function homeView(
  data: RoutineData,
  student: Student,
  events: readonly AcademicEventRow[],
  today: string,
  now: string,
  { lookaheadDays = 14 }: HomeOptions = {},
): HomeView {
  const nowMin = toMinutes(now);
  const todayR = routineFor(data, student, today);
  const restToday = todayR.entries.filter((e) => toMinutes(e.end) > nowMin);
  const firstHeld = restToday.find(held);

  let next: NextClass | null = null;
  let list: HomeView["list"] = null;
  if (firstHeld) {
    next = {
      date: today,
      entry: firstHeld,
      when: toMinutes(firstHeld.start) <= nowMin ? "now" : "today",
    };
    list = { date: today, isToday: true, entries: restToday };
  } else {
    for (let i = 1; i <= lookaheadDays; i += 1) {
      const date = addDays(today, i);
      const r = routineFor(data, student, date);
      const first = r.entries.find(held);
      if (!first) continue;
      next = { date, entry: first, when: i === 1 ? "tomorrow" : "later" };
      list = { date, isToday: false, entries: r.entries };
      break;
    }
  }

  const until = addDays(today, lookaheadDays);
  const upcoming = events
    .filter((e) => !e.deleted_at && e.date >= today && e.date <= until && forStudent(e, student))
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) || (a.start_time ?? "").localeCompare(b.start_time ?? ""),
    );
  const isExam = (k: EventKind) => (EXAM_KINDS as readonly string[]).includes(k);

  return {
    today: todayR,
    hasClassesToday: todayR.entries.some(held),
    next,
    list,
    exams: upcoming.filter((e) => isExam(e.kind)),
    deadlines: upcoming.filter((e) => !isExam(e.kind)),
  };
}

/**
 * The version banner (RT-8): the version in effect today, while it is newer
 * than `changed_badge_days` and the student has not closed it.
 */
export function versionBanner<V extends VersionRowLite>(
  versions: readonly V[],
  semesterId: string,
  today: string,
  nowMs: number,
  badgeDays: number,
  dismissedId: string | null,
): V | null {
  const v = versionInEffectFor(versions, semesterId, today);
  if (!v || v.id === dismissedId || !v.published_at) return null;
  const age = nowMs - Date.parse(v.published_at);
  return age >= 0 && age <= badgeDays * 86_400_000 ? v : null;
}
