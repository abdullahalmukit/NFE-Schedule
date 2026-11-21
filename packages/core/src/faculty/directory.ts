/**
 * Faculty directory and the Teacher / Course screens (FAC-1, FAC-2, RT-11):
 * the directory list with search, which of the student's classes a teacher
 * takes, the teachers of a course by section, and phone / email links.
 * Contact fields come from the `faculty_directory` view, which already
 * blanks what a teacher's `contact_visibility` hides.
 */
import {
  versionInEffectFor,
  type ClassSlotRow,
  type RoutineData,
  type Student,
} from "../routine/compute";
import { isStudentSlot, weekClassesOf, type WeekItem } from "../routine/student";

export interface DirectoryRow {
  id: string;
  initial: string;
  full_name: string | null;
  designation: string | null;
  /** Department code ("NFE", "ITM"). */
  department: string | null;
  is_guest: boolean;
  status: string;
  deleted_at?: string | null;
}

const fold = (s: string | null | undefined) => (s ?? "").toLowerCase().trim();

/**
 * Teachers who have not left, best match first: initial, then name start,
 * then any word of the name or designation. Without a query: home-department
 * teachers A–Z by name, then guest teachers.
 */
export function directoryList<T extends DirectoryRow>(rows: readonly T[], query = ""): T[] {
  const q = fold(query);
  const words = q.split(/\s+/).filter(Boolean);
  const people = rows.filter((r) => !r.deleted_at && r.status !== "left");
  const byName = (a: T, b: T) =>
    (a.full_name || a.initial).localeCompare(b.full_name || b.initial) ||
    a.initial.localeCompare(b.initial);
  if (!q) {
    return [...people].sort((a, b) => Number(a.is_guest) - Number(b.is_guest) || byName(a, b));
  }
  const score = (r: T) => {
    const initial = fold(r.initial);
    const name = fold(r.full_name);
    const text = `${name} ${fold(r.designation)} ${fold(r.department)}`;
    if (initial === q) return 0;
    if (initial.startsWith(q)) return 1;
    if (name.startsWith(q)) return 2;
    if (words.every((w) => text.includes(w))) return 3;
    return -1;
  };
  return people
    .map((r) => ({ r, s: score(r) }))
    .filter((x) => x.s >= 0)
    .sort((a, b) => a.s - b.s || byName(a.r, b.r))
    .map((x) => x.r);
}

/** The student's own classes (in the version in effect on `date`) that this teacher takes — "Teaches you". */
export function teachesStudent(
  data: Pick<RoutineData, "semesterId" | "versions" | "slots" | "timeSlots" | "workingDays">,
  student: Student,
  facultyId: string,
  date: string,
): { day: number; item: WeekItem }[] {
  return weekClassesOf(data, "teacher", facultyId, date).flatMap((d) =>
    d.items.filter((it) => isStudentSlot(it.slot, student)).map((item) => ({ day: d.day, item })),
  );
}

export interface CourseSection {
  sectionId: string;
  /** Teachers of the section's theory and lab classes, by the first day they teach it. */
  facultyIds: string[];
  /** Lab groups with their own sessions of the course. */
  labGroupIds: string[];
  classesPerWeek: number;
}

/** Sections offering a course in the version in effect, with their teachers (N-5). */
export function courseSections(
  data: Pick<RoutineData, "semesterId" | "versions" | "slots">,
  courseId: string,
  date: string,
  sectionOrder: (sectionId: string) => string,
): CourseSection[] {
  const version = versionInEffectFor(data.versions, data.semesterId, date);
  if (!version) return [];
  const bySection = new Map<string, ClassSlotRow[]>();
  for (const s of data.slots) {
    if (s.deleted_at || s.version_id !== version.id || s.course_id !== courseId) continue;
    bySection.set(s.section_id, [...(bySection.get(s.section_id) ?? []), s]);
  }
  const uniq = (xs: (string | null)[]) => [...new Set(xs.filter((x): x is string => Boolean(x)))];
  return [...bySection.entries()]
    .map(([sectionId, slots]) => {
      const ordered = [...slots].sort((a, b) => a.day - b.day);
      return {
        sectionId,
        facultyIds: uniq(ordered.map((s) => s.faculty_id)),
        labGroupIds: uniq(ordered.map((s) => s.lab_group_id)).sort(),
        classesPerWeek: slots.length,
      };
    })
    .sort((a, b) =>
      sectionOrder(a.sectionId).localeCompare(sectionOrder(b.sectionId), undefined, {
        numeric: true,
      }),
    );
}

/** `tel:` link from a stored phone ("+880 1711-000000" → "tel:+8801711000000"); null if unusable. */
export function phoneLink(phone: string | null | undefined): string | null {
  const digits = (phone ?? "").replace(/[^\d+]/g, "");
  return digits.replace(/\+/g, "").length >= 3 ? `tel:${digits}` : null;
}

/** `mailto:` link; null when the email is hidden or not an address. */
export function emailLink(email: string | null | undefined): string | null {
  const e = (email ?? "").trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? `mailto:${e}` : null;
}
