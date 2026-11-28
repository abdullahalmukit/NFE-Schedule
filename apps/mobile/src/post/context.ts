import { versionInEffectFor, type Locale } from "@nfe/core";
import type { RoutineLocal } from "../routine/use-routine-data";

/** What every N-6 form needs from the post screen. */
export interface PostContext {
  sectionId: string;
  role: "cr" | "faculty";
  userId: string;
  local: RoutineLocal;
  locale: Locale;
  today: string;
  startDay: number;
  dayNames: readonly string[];
  online: boolean;
  saving: boolean;
  /** Shows a validation message ("post.err.<code>"). */
  fail: (code: string) => void;
  /** Runs one insert or update; true when it worked (the screen shows the result). */
  send: (write: () => PromiseLike<{ error: { code?: string } | null }>) => Promise<boolean>;
}

/**
 * Result of an update that should change one row (`.select("id")`). RLS hides a
 * row the user may not change, so "no row updated" is reported as not allowed.
 */
export async function oneRow(
  update: PromiseLike<{ data: unknown[] | null; error: { code?: string } | null }>,
): Promise<{ error: { code?: string } | null }> {
  const { data, error } = await update;
  if (error) return { error };
  return data?.length ? { error: null } : { error: { code: "42501" } };
}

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
) {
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
