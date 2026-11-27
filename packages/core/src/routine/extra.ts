/**
 * Extra (retake / improvement) courses, N-10 (ME-1): which courses the
 * routine in effect has, which sections teach a course and when, and the
 * row a student saves. The chosen classes then join the student's routine
 * through `Student.extra` (`routineFor`).
 */
import { z } from "zod";
import { versionInEffectFor, type RoutineData } from "./compute";

export interface OfferingSession {
  slotId: string;
  day: number;
  /** "08:20" (24 h). */
  start: string;
  end: string;
  labGroupId: string | null;
}

export interface Offering {
  sectionId: string;
  /** Lab groups with their own sessions of the course (pick one); empty = none. */
  labGroupIds: string[];
  /** Day, then time. */
  sessions: OfferingSession[];
}

type Data = Pick<RoutineData, "semesterId" | "versions" | "slots" | "timeSlots">;

const live = <T extends { deleted_at?: string | null }>(rows: readonly T[] | undefined) =>
  (rows ?? []).filter((r) => !r.deleted_at);
const hhmm = (t: string) => t.slice(0, 5);

function versionSlots(data: Data, date: string) {
  const version = versionInEffectFor(data.versions, data.semesterId, date);
  return version ? live(data.slots).filter((s) => s.version_id === version.id) : [];
}

/** Ids of the courses with classes in the routine in effect on the date. */
export function offeredCourseIds(data: Data, date: string): Set<string> {
  return new Set(versionSlots(data, date).map((s) => s.course_id));
}

/**
 * Sections teaching a course in the routine in effect, with their sessions
 * and lab groups. `exceptSectionId` leaves out the student's own section
 * (its classes are in the routine already).
 */
export function courseOfferings(
  data: Data,
  courseId: string,
  date: string,
  exceptSectionId?: string | null,
): Offering[] {
  const slotsById = new Map(live(data.timeSlots).map((s) => [s.id, s]));
  const slotsByPos = new Map(live(data.timeSlots).map((s) => [s.position, s]));
  const map = new Map<string, Offering>();
  for (const s of versionSlots(data, date)) {
    if (s.course_id !== courseId || s.section_id === exceptSectionId) continue;
    const first = slotsById.get(s.time_slot_id);
    if (!first) continue;
    const last = slotsByPos.get(first.position + Math.max(1, s.span) - 1) ?? first;
    const o = map.get(s.section_id) ?? { sectionId: s.section_id, labGroupIds: [], sessions: [] };
    o.sessions.push({
      slotId: s.id,
      day: s.day,
      start: hhmm(first.start_time),
      end: hhmm(last.end_time),
      labGroupId: s.lab_group_id,
    });
    if (s.lab_group_id && !o.labGroupIds.includes(s.lab_group_id)) {
      o.labGroupIds.push(s.lab_group_id);
    }
    map.set(s.section_id, o);
  }
  for (const o of map.values()) {
    o.sessions.sort((a, b) => a.day - b.day || a.start.localeCompare(b.start));
  }
  return [...map.values()];
}

/**
 * The row saved for an extra course (checked before it is queued). A section
 * whose course has lab-group sessions needs a lab group, or the student would
 * get every group's sessions.
 */
export function extraEnrolmentRow(offering: Offering | undefined) {
  return z
    .object({
      id: z.string().uuid(),
      user_id: z.string().uuid(),
      semester_id: z.string().uuid(),
      course_id: z.string().uuid(),
      section_id: z.string().uuid(),
      lab_group_id: z.string().uuid().nullable(),
    })
    .refine((r) => offering?.sectionId === r.section_id, {
      message: "extra.err.section",
      path: ["section_id"],
    })
    .refine(
      (r) =>
        !offering?.labGroupIds.length ||
        (r.lab_group_id !== null && offering.labGroupIds.includes(r.lab_group_id)),
      { message: "extra.err.lab", path: ["lab_group_id"] },
    );
}
