/**
 * Attendance tracker (ME-2, N-11 and the class sheet): private marks per class
 * and date, per-course percentages and the dated list of past classes.
 */
import { z } from "zod";
import { addDays } from "../routine/home";
import { routineFor, type RoutineData, type RoutineEntry, type Student } from "../routine/compute";

export type AttendanceStatus = "attended" | "missed";

export interface AttendanceRecord {
  id: string;
  user_id: string;
  class_slot_id: string | null;
  exception_id: string | null;
  course_id: string;
  date: string;
  status: AttendanceStatus | "cancelled";
  deleted_at?: string | null;
}

/** The class a mark belongs to: the routine slot, or the makeup exception. */
export function classKeyOf(entry: Pick<RoutineEntry, "classSlotId" | "exceptionId">): string {
  return entry.classSlotId ?? entry.exceptionId ?? "";
}

function fnv(text: string, seed: number): string {
  let h = seed >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/**
 * One fixed id per student, class and date. The database allows one mark per
 * class and date even after a mark is removed (`attendance_unique` ignores
 * `deleted_at`), so marking again must update the same row, never add one.
 */
export function attendanceId(userId: string, classKey: string, date: string): string {
  const text = `${userId}|${classKey}|${date}`;
  const hex = [0x811c9dc5, 0x01000193, 0x9e3779b9, 0x85ebca6b].map((s) => fnv(text, s)).join("");
  // Shape it as a version-5-style UUID so every validator accepts it.
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `5${hex.slice(13, 16)}`,
    `${((parseInt(hex[16]!, 16) & 0x3) | 0x8).toString(16)}${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join("-");
}

/** The row queued for a mark (checked before it is saved). */
export const attendanceRow = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  class_slot_id: z.string().uuid().nullable(),
  exception_id: z.string().uuid().nullable(),
  course_id: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(["attended", "missed"]),
  deleted_at: z.null(),
});

/** Build the row for marking an entry on a date. */
export function attendanceFor(
  userId: string,
  entry: Pick<RoutineEntry, "classSlotId" | "exceptionId" | "courseId" | "status">,
  date: string,
  status: AttendanceStatus,
) {
  const makeup = entry.status === "makeup";
  return {
    id: attendanceId(userId, classKeyOf(entry), date),
    user_id: userId,
    class_slot_id: makeup ? null : entry.classSlotId,
    exception_id: makeup ? entry.exceptionId : null,
    course_id: entry.courseId,
    date,
    status,
    deleted_at: null,
  };
}

/**
 * A class can be marked when it is the student's own (not another section
 * opened to look at), took place (not cancelled) and is not in the future.
 */
export function canMark(
  entry: Pick<RoutineEntry, "sectionId" | "labGroupId" | "courseId" | "status">,
  student: Student | null,
  date: string,
  today: string,
): boolean {
  if (!student || entry.status === "cancelled" || date > today) return false;
  if (entry.sectionId === student.sectionId) {
    return !entry.labGroupId || entry.labGroupId === student.labGroupId;
  }
  return (student.extra ?? []).some(
    (x) =>
      x.section_id === entry.sectionId &&
      x.course_id === entry.courseId &&
      (!entry.labGroupId || !x.lab_group_id || x.lab_group_id === entry.labGroupId),
  );
}

/** Marks keyed by `classKey|date`. */
export function marksByClass(records: readonly AttendanceRecord[]): Map<string, AttendanceRecord> {
  const out = new Map<string, AttendanceRecord>();
  for (const r of records) {
    if (r.deleted_at) continue;
    out.set(`${r.class_slot_id ?? r.exception_id ?? ""}|${r.date}`, r);
  }
  return out;
}

export interface PastClass {
  date: string;
  entry: RoutineEntry;
  mark: AttendanceStatus | null;
}

/**
 * The student's classes that took place from `from` to `to` (both included),
 * newest first, with their marks. Cancelled classes and days off are left out.
 */
export function pastClasses(
  data: RoutineData,
  student: Student,
  records: readonly AttendanceRecord[],
  from: string,
  to: string,
  courseId?: string,
): PastClass[] {
  const marks = marksByClass(records);
  const out: PastClass[] = [];
  // Guard against a wrong range: at most one year.
  for (let d = to, i = 0; d >= from && i < 366; d = addDays(d, -1), i++) {
    const day = routineFor(data, student, d);
    const entries = day.entries.filter(
      (e) => e.status !== "cancelled" && (!courseId || e.courseId === courseId),
    );
    for (const entry of [...entries].reverse()) {
      const m = marks.get(`${classKeyOf(entry)}|${d}`);
      out.push({
        date: d,
        entry,
        mark: m && m.status !== "cancelled" ? m.status : null,
      });
    }
  }
  return out;
}

export interface CourseAttendance {
  courseId: string;
  attended: number;
  missed: number;
  /** Classes that took place but are not marked. */
  unmarked: number;
  /** attended / (attended + missed), 0–100; null before the first mark. */
  percent: number | null;
}

/** Per-course totals from the past classes (N-11), by course id. */
export function courseAttendance(past: readonly PastClass[]): CourseAttendance[] {
  const map = new Map<string, CourseAttendance>();
  for (const p of past) {
    const c = map.get(p.entry.courseId) ?? {
      courseId: p.entry.courseId,
      attended: 0,
      missed: 0,
      unmarked: 0,
      percent: null,
    };
    if (p.mark === "attended") c.attended += 1;
    else if (p.mark === "missed") c.missed += 1;
    else c.unmarked += 1;
    map.set(c.courseId, c);
  }
  return [...map.values()].map((c) => ({
    ...c,
    percent:
      c.attended + c.missed ? Math.round((c.attended / (c.attended + c.missed)) * 100) : null,
  }));
}
