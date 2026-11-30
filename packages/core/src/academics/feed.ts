/**
 * Academics tab and posting (AC-1…3, NT-1, CR-5): which notices and
 * academic events a student sees, who the section's CRs are, and which
 * sections the signed-in user may post to. RLS decides who can post; the
 * phone only offers what the server will accept. Notices are readable by
 * every active member, so "is it mine" is decided here.
 */
import { z } from "zod";
import type { ClassSlotRow, Student, VersionRowLite } from "../routine/compute";
import type { AcademicEventRow, EventKind } from "../routine/home";

export const NOTICE_SCOPES = ["department", "batch", "section", "lab_group", "course"] as const;
export type NoticeScope = (typeof NOTICE_SCOPES)[number];

export interface NoticeRow {
  id: string;
  title: string;
  body: string;
  scope: NoticeScope;
  batch_id: string | null;
  section_id: string | null;
  lab_group_id: string | null;
  course_id: string | null;
  pinned: boolean;
  author_role: "admin" | "cr" | "faculty";
  author_id?: string | null;
  published_at: string;
  expires_at: string | null;
  deleted_at?: string | null;
}

/**
 * NT-1: department and own-batch notices, own section / lab group / course, and
 * those of extra courses; for a teacher, those of the batches and sections they
 * have. Pinned first, newest first.
 */
export function noticesFor<T extends NoticeRow>(
  notices: readonly T[],
  student: Student,
  nowIso: string,
): T[] {
  const extra = student.extra ?? [];
  const teacher = student.teacher;
  const mine = (n: T) => {
    if (teacher) {
      // FAC-3: department notices, notices about a course the teacher has in
      // that section, and lab group notices naming no course for a lab group
      // they take. Same rule as SQL `event_recipients`; their own notices too.
      if (n.scope === "department") return true;
      if (teacher.userId && n.author_id === teacher.userId) return true;
      return teacherPost(teacher, n.section_id, n.lab_group_id, n.course_id);
    }
    switch (n.scope) {
      case "department":
        return true;
      case "batch":
        return n.batch_id !== null && n.batch_id === student.batchId;
      case "section":
        return (
          n.section_id === student.sectionId || extra.some((x) => x.section_id === n.section_id)
        );
      case "lab_group":
        return (
          (n.section_id === student.sectionId && n.lab_group_id === student.labGroupId) ||
          extra.some((x) => x.section_id === n.section_id && x.lab_group_id === n.lab_group_id)
        );
      case "course":
        return (
          n.section_id === student.sectionId ||
          extra.some((x) => x.section_id === n.section_id && x.course_id === n.course_id)
        );
    }
  };
  return notices
    .filter((n) => !n.deleted_at && (!n.expires_at || n.expires_at > nowIso) && mine(n))
    .sort(
      (a, b) => Number(b.pinned) - Number(a.pinned) || b.published_at.localeCompare(a.published_at),
    );
}

/** Exams tab split (AC-1). Same kinds Home counts as exams; the rest are deadlines. */
export const QUIZ_LAB_KINDS: readonly EventKind[] = ["quiz", "lab_exam", "presentation"];
export const MID_FINAL_KINDS: readonly EventKind[] = ["mid", "final"];

/**
 * FAC-3: a post a teacher sees and is notified of (SQL `event_recipients`):
 * about a course they have in that section, or, naming no course, posted to a
 * lab group they take. Posts about other courses and section posts naming no
 * course are for the students.
 */
export function teacherPost(
  teacher: NonNullable<Student["teacher"]>,
  sectionId: string | null,
  labGroupId: string | null,
  courseId: string | null,
): boolean {
  if (courseId) {
    return teacher.taught.some((t) => t.sectionId === sectionId && t.courseId === courseId);
  }
  return labGroupId !== null && (teacher.labGroups ?? []).includes(labGroupId);
}

export function eventForStudent(e: AcademicEventRow, s: Student): boolean {
  if (s.teacher) {
    // The teacher's own post always shows, so they can edit or delete it.
    if (s.teacher.userId && e.created_by === s.teacher.userId) return true;
    return teacherPost(s.teacher, e.section_id, e.lab_group_id, e.course_id);
  }
  if (e.section_id === s.sectionId) return !e.lab_group_id || e.lab_group_id === s.labGroupId;
  return (s.extra ?? []).some(
    (x) =>
      x.section_id === e.section_id &&
      (!e.course_id || x.course_id === e.course_id) &&
      (!e.lab_group_id || !x.lab_group_id || x.lab_group_id === e.lab_group_id),
  );
}

export interface AcademicLists<T> {
  quizzesLabs: T[];
  midFinal: T[];
  deadlines: T[];
}

/** Upcoming events of the student (from `today`), by date then time, split for the tabs. */
export function academicLists<T extends AcademicEventRow>(
  events: readonly T[],
  student: Student,
  today: string,
): AcademicLists<T> {
  const list = events
    .filter((e) => !e.deleted_at && e.date >= today && eventForStudent(e, student))
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) || (a.start_time ?? "").localeCompare(b.start_time ?? ""),
    );
  return {
    quizzesLabs: list.filter((e) => QUIZ_LAB_KINDS.includes(e.kind)),
    midFinal: list.filter((e) => MID_FINAL_KINDS.includes(e.kind)),
    deadlines: list.filter(
      (e) => !QUIZ_LAB_KINDS.includes(e.kind) && !MID_FINAL_KINDS.includes(e.kind),
    ),
  };
}

export interface SectionCrRow {
  section_id: string;
  semester_id: string;
  user_id: string;
  full_name: string | null;
  /** Phone and email from the CR's application; filled for signed-in members (CR list profile). */
  phone?: string | null;
  email?: string | null;
  /** Photo of the CR's account (Google), for signed-in members. */
  avatar_url?: string | null;
  deleted_at?: string | null;
}

/**
 * Current CRs of a section (AC-3): this semester's, or every unrevoked one when
 * `cr.policy.expire_with_semester` is off (`anySemester`).
 */
export function crsOf<T extends SectionCrRow>(
  rows: readonly T[],
  sectionId: string,
  semesterId: string,
  anySemester = false,
): T[] {
  return rows.filter(
    (r) =>
      !r.deleted_at && r.section_id === sectionId && (anySemester || r.semester_id === semesterId),
  );
}

export interface PostTarget {
  sectionId: string;
  /** `notices.author_role`: a CR posts as CR even if they also teach there. */
  role: "cr" | "faculty";
}

/**
 * Sections the user may post to from the phone (CR-5, FAC-3): CR of the
 * section this semester, or teacher of a class in a published version of
 * the semester. Same rule as SQL `can_post_to_section` minus admin areas
 * (admins post from the web).
 */
export function postTargets(input: {
  userId: string | null;
  facultyId: string | null;
  semesterId: string;
  /** `cr.policy.expire_with_semester` off: CR roles of past semesters still count. */
  anySemester?: boolean;
  sectionCrs: readonly SectionCrRow[];
  versions: readonly VersionRowLite[];
  slots: readonly ClassSlotRow[];
}): PostTarget[] {
  if (!input.userId) return [];
  const out = new Map<string, PostTarget["role"]>();
  for (const r of input.sectionCrs) {
    if (
      !r.deleted_at &&
      r.user_id === input.userId &&
      (input.anySemester || r.semester_id === input.semesterId)
    ) {
      out.set(r.section_id, "cr");
    }
  }
  if (input.facultyId) {
    const published = new Set(
      input.versions
        .filter(
          (v) => !v.deleted_at && v.status === "published" && v.semester_id === input.semesterId,
        )
        .map((v) => v.id),
    );
    for (const s of input.slots) {
      if (!s.deleted_at && published.has(s.version_id) && s.faculty_id === input.facultyId) {
        if (!out.has(s.section_id)) out.set(s.section_id, "faculty");
      }
    }
  }
  return [...out.entries()].map(([sectionId, role]) => ({ sectionId, role }));
}

// ---------------------------------------------------------------- forms (N-6)

const uuid = z.string().uuid();
const optionalId = z
  .string()
  .trim()
  .refine((v) => v === "" || uuid.safeParse(v).success, "id")
  .transform((v) => v || null);
const optionalTime = z
  .string()
  .trim()
  .refine((v) => v === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(v), "time")
  .transform((v) => v || null);
const text = (max: number, code: string) => z.string().trim().min(1, code).max(max, code);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "long")
    .transform((v) => v || null);

/** Section, lab group or course notice from a CR or teacher (NT-1). Error messages are codes. */
export const noticeForm = z
  .object({
    section_id: uuid,
    target: z.enum(["section", "lab_group", "course"]),
    lab_group_id: optionalId,
    course_id: optionalId,
    title: text(120, "title"),
    body: text(2000, "body"),
  })
  .superRefine((v, ctx) => {
    if (v.target === "lab_group" && !v.lab_group_id)
      ctx.addIssue({ code: "custom", path: ["lab_group_id"], message: "labGroup" });
    if (v.target === "course" && !v.course_id)
      ctx.addIssue({ code: "custom", path: ["course_id"], message: "course" });
  })
  .transform((v) => ({
    scope: v.target as NoticeScope,
    section_id: v.section_id,
    lab_group_id: v.target === "lab_group" ? v.lab_group_id : null,
    course_id: v.target === "course" ? v.course_id : null,
    title: v.title,
    body: v.body,
  }));
export type NoticeInput = z.infer<typeof noticeForm>;

export const EVENT_KINDS = [
  "quiz",
  "lab_exam",
  "mid",
  "final",
  "assignment",
  "presentation",
  "other",
] as const satisfies readonly EventKind[];

/** Exam or deadline (AC-2): date, "in class time" or a time, room, syllabus, optional lab group. */
export const academicEventForm = z
  .object({
    section_id: uuid,
    kind: z.enum(EVENT_KINDS),
    title: text(120, "title"),
    course_id: optionalId,
    lab_group_id: optionalId,
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date"),
    in_class_time: z.boolean(),
    start_time: optionalTime,
    end_time: optionalTime,
    room_id: optionalId,
    syllabus: optionalText(300),
    note: optionalText(300),
  })
  .superRefine((v, ctx) => {
    if (v.in_class_time) return;
    if (v.end_time && !v.start_time)
      ctx.addIssue({ code: "custom", path: ["start_time"], message: "time" });
    if (v.start_time && v.end_time && v.end_time <= v.start_time)
      ctx.addIssue({ code: "custom", path: ["end_time"], message: "time" });
  })
  .transform((v) => ({
    ...v,
    start_time: v.in_class_time ? null : v.start_time,
    end_time: v.in_class_time ? null : v.end_time,
  }));
export type AcademicEventInput = z.infer<typeof academicEventForm>;

const optionalDate = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "date")
  .transform((v) => v || null);

/**
 * Admin notice (A-11, ADM-NT-1): any scope, pinned, optional last day.
 * Values come from an HTML form as strings; only the ids the scope needs
 * are kept. A lab-group notice gets its section from the lab group (server).
 * The last day ends at 23:59 Dhaka time, like the rest of the admin panel.
 */
export const adminNoticeForm = z
  .object({
    scope: z.enum(NOTICE_SCOPES),
    /** "notice" = notice board (Department tab for whole-department) + notification; "notification" = inbox only. */
    show_in: z.enum(["notice", "notification"]).default("notice"),
    batch_id: optionalId,
    section_id: optionalId,
    lab_group_id: optionalId,
    course_id: optionalId,
    title: text(120, "title"),
    body: text(2000, "body"),
    pinned: z
      .string()
      .optional()
      .transform((v) => v === "on"),
    expires_on: optionalDate,
  })
  .superRefine((v, ctx) => {
    const need = (ok: boolean, path: string) => {
      if (!ok) ctx.addIssue({ code: "custom", path: [path], message: path });
    };
    if (v.scope === "batch") need(!!v.batch_id, "batch");
    if (v.scope === "section" || v.scope === "course") need(!!v.section_id, "section");
    if (v.scope === "lab_group") need(!!v.lab_group_id, "labGroup");
    if (v.scope === "course") need(!!v.course_id, "course");
  })
  .transform((v) => ({
    scope: v.scope,
    show_in: v.show_in,
    batch_id: v.scope === "batch" ? v.batch_id : null,
    section_id: v.scope === "section" || v.scope === "course" ? v.section_id : null,
    lab_group_id: v.scope === "lab_group" ? v.lab_group_id : null,
    course_id: v.scope === "course" ? v.course_id : null,
    title: v.title,
    body: v.body,
    pinned: v.pinned,
    expires_on: v.expires_on,
    expires_at: v.expires_on ? `${v.expires_on}T23:59:59+06:00` : null,
  }));
export type AdminNoticeInput = z.infer<typeof adminNoticeForm>;
