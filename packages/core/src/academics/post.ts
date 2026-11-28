/**
 * N-6 post form helpers used by the phone and the web: the courses of a
 * section, a course's teacher (for a makeup class), and the check that an
 * edit or delete changed exactly the row it meant to.
 */
import { versionInEffectFor } from "../routine/compute";
import type { RoutineLocal } from "../routine/local";

/** Courses the section has in the version in effect on `date`, by code. */
export function coursesOfSection(local: RoutineLocal, sectionId: string, date: string) {
  const data = local.data;
  if (!data) return [];
  const v = versionInEffectFor(data.versions, data.semesterId, date);
  const ids = new Set(
    data.slots
      .filter((s) => s.version_id === v?.id && s.section_id === sectionId)
      .map((s) => s.course_id),
  );
  return [...ids]
    .map((id) => ({ value: id, label: local.names.courseCode(id) }))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
}

/** First teacher of a course in a section (for a makeup class). */
export function teacherOfCourse(
  local: RoutineLocal,
  sectionId: string,
  courseId: string,
  date: string,
): string {
  const data = local.data;
  if (!data) return "";
  const v = versionInEffectFor(data.versions, data.semesterId, date);
  return (
    data.slots.find(
      (s) =>
        s.version_id === v?.id &&
        s.section_id === sectionId &&
        s.course_id === courseId &&
        s.faculty_id,
    )?.faculty_id ?? ""
  );
}

/**
 * Result of an update meant to change one row (`.select("id")`). Row-level
 * security hides a row the user may not change, so "no row" is "not allowed".
 */
export async function oneRow(
  update: PromiseLike<{ data: unknown[] | null; error: { code?: string } | null }>,
): Promise<{ error: { code?: string } | null }> {
  const { data, error } = await update;
  if (error) return { error };
  return data?.length ? { error: null } : { error: { code: "42501" } };
}
