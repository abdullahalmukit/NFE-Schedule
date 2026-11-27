/**
 * FAC-3 quick alert (N-6): a teacher's classes still to come today, each with
 * one-tap "Cancelled" (a class exception, like N-6 Class change) and
 * "Running 15 min late" (a notice to the class's section or lab group that
 * expires at the end of the day). Both reach students by push (NT-2).
 */
import { formatTime, localDigits, toMinutes } from "../format/time";
import { fill, t } from "../i18n";
import { routineFor, type RoutineData, type RoutineEntry, type Student } from "../routine/compute";
import type { Names } from "../routine/local";

export const QUICK_LATE_MINUTES = 15;

/** Today's classes of the teacher that have not ended and are not cancelled. */
export function quickAlertClasses(
  data: RoutineData,
  teacher: Student,
  today: string,
  now: string,
): RoutineEntry[] {
  if (!teacher.teacher) return [];
  const nowMin = toMinutes(now);
  return routineFor(data, teacher, today).entries.filter(
    (e) => e.status !== "cancelled" && toMinutes(e.end) > nowMin,
  );
}

/**
 * `class_exceptions` row for "Cancelled". Only an unchanged class can be
 * cancelled in one tap (a class has one exception per day); a moved, makeup
 * or room-changed class is changed from Class change.
 */
export function quickCancelRow(entry: RoutineEntry, date: string, userId: string) {
  return entry.classSlotId && entry.status === "normal"
    ? {
        type: "cancelled" as const,
        class_slot_id: entry.classSlotId,
        section_id: entry.sectionId,
        lab_group_id: entry.labGroupId,
        date,
        created_by: userId,
      }
    : null;
}

/**
 * `notices` row for "Running 15 min late", in English and Bangla (students
 * read in either language; a notice has one text).
 */
export function quickLateNotice(opts: {
  entry: RoutineEntry;
  date: string;
  names: Names;
  userId: string;
  minutes?: number;
}) {
  const { entry, names } = opts;
  const minutes = opts.minutes ?? QUICK_LATE_MINUTES;
  const line = (locale: "en" | "bn") =>
    fill(t(locale, "qa.lateText"), {
      course: names.courseCode(entry.courseId),
      time: formatTime(entry.start, "file", locale),
      min: localDigits(minutes, locale),
    });
  return {
    scope: entry.labGroupId ? ("lab_group" as const) : ("section" as const),
    section_id: entry.sectionId,
    lab_group_id: entry.labGroupId,
    course_id: null,
    title: line("en"),
    body: line("bn"),
    author_id: opts.userId,
    author_role: "faculty" as const,
    expires_at: `${opts.date}T23:59:59+06:00`,
  };
}
