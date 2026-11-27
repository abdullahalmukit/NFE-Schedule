/** Notes per course (ME-3, N-12): private to the student, saved offline. */
import { z } from "zod";
import { versionInEffectFor, type RoutineData, type Student } from "../routine/compute";
import { isStudentSlot } from "../routine/student";

export interface NoteRow {
  id: string;
  user_id: string;
  course_id: string | null;
  title: string | null;
  body: string;
  updated_at: string;
  deleted_at?: string | null;
}

/** The note editor's values; a note needs a title or some text. */
export const noteForm = z
  .object({
    course_id: z.string().uuid().nullable(),
    title: z
      .string()
      .trim()
      .max(120, { message: "nt.err.title" })
      .transform((v) => v || null),
    body: z.string().max(20_000, { message: "nt.err.body" }),
  })
  .refine((v) => Boolean(v.title) || v.body.trim().length > 0, {
    message: "nt.err.empty",
    path: ["body"],
  });

export type NoteFormValues = z.infer<typeof noteForm>;

/** Live notes, newest first, optionally of one course ("" = notes without a course). */
export function notesList(rows: readonly NoteRow[], courseId?: string | null): NoteRow[] {
  return rows
    .filter((r) => !r.deleted_at)
    .filter((r) => courseId === undefined || (r.course_id ?? "") === (courseId ?? ""))
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

/** First line of a note for the list: the title, else the start of the text. */
export function noteHeading(note: Pick<NoteRow, "title" | "body">, max = 60): string {
  if (note.title?.trim()) return note.title.trim();
  const first = note.body.trim().split("\n")[0] ?? "";
  return first.length > max ? `${first.slice(0, max - 1)}…` : first;
}

/**
 * The courses the student takes in the routine in effect on the date (own
 * section, own lab group, extra courses): the course choices of the note
 * editor and the attendance list.
 */
export function studentCourseIds(
  data: Pick<RoutineData, "semesterId" | "versions" | "slots">,
  student: Student,
  date: string,
): string[] {
  const version = versionInEffectFor(data.versions, data.semesterId, date);
  if (!version) return [];
  const ids = new Set<string>();
  for (const s of data.slots) {
    if (!s.deleted_at && s.version_id === version.id && isStudentSlot(s, student)) {
      ids.add(s.course_id);
    }
  }
  return [...ids];
}
