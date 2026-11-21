/**
 * Local routine data in the shapes `@nfe/core` expects, plus name lookups
 * (course title, teacher initial, "AB-1: 304", "263-A") shared by Home,
 * Routine, Search, the week list and "What changed" (SYNC-1: local only).
 */
import { useMemo } from "react";
import type {
  AcademicEventRow,
  CalendarDayRow,
  ClassSlotRow,
  ExceptionRow,
  ExtraEnrolment,
  Locale,
  RoutineData,
  SearchItem,
  Student,
  TimeSlotRow,
  VersionRowLite,
} from "@nfe/core";
import { useAuth } from "../auth/auth-provider";
import { useSettings } from "../settings/use-settings";
import { useTables } from "../sync/use-tables";

const TABLES = [
  "semesters",
  "time_slots",
  "routine_versions",
  "class_slots",
  "class_exceptions",
  "calendar_days",
  "extra_enrolments",
  "academic_events",
  "notices",
  "courses",
  "faculty_directory",
  "rooms",
  "buildings",
  "batches",
  "sections",
  "lab_groups",
] as const;

export type Row = Record<string, unknown>;
export type Version = VersionRowLite & { label: string };

export const str = (v: unknown) => (typeof v === "string" ? v : "");
const live = (rows: Row[] | undefined) => (rows ?? []).filter((r) => !r.deleted_at);
const byId = (rows: Row[] | undefined) => new Map(live(rows).map((r) => [str(r.id), r]));

export interface Names {
  courseCode: (id: string | null | undefined) => string;
  courseTitle: (id: string | null | undefined) => string;
  course: (id: string | null | undefined) => Row | undefined;
  teacherInitial: (id: string | null | undefined) => string;
  teacher: (id: string | null | undefined) => Row | undefined;
  room: (id: string | null | undefined) => string;
  /** "263-A" */
  section: (id: string | null | undefined) => string;
  /** "A1" */
  labGroup: (id: string | null | undefined) => string;
  batchOfSection: (id: string | null | undefined) => string | null;
}

export interface RoutineLocal {
  loaded: boolean;
  semester: Row | undefined;
  /** Null until a semester is active. */
  data: RoutineData | null;
  versions: Version[];
  events: AcademicEventRow[];
  notices: Row[];
  extra: ExtraEnrolment[];
  /** The signed-in student's own class, or null (guest, no section yet). */
  own: Student | null;
  names: Names;
  searchItems: SearchItem[];
}

export function useRoutineData(): RoutineLocal {
  const local = useTables(TABLES);
  const setting = useSettings();
  const auth = useAuth();
  const locale: Locale = auth.locale;
  // readSetting parses on every call; a string keeps the memo stable.
  const workingKey = setting("week").working_days.join(",");
  const profile = auth.stage === "ready" ? auth.profile : null;

  return useMemo(() => {
    const courses = byId(local?.courses);
    const faculty = byId(local?.faculty_directory);
    const rooms = byId(local?.rooms);
    const buildings = byId(local?.buildings);
    const batches = byId(local?.batches);
    const sections = byId(local?.sections);
    const labs = byId(local?.lab_groups);

    const names: Names = {
      course: (id) => (id ? courses.get(id) : undefined),
      courseCode: (id) => str(id ? courses.get(id)?.code : ""),
      courseTitle: (id) => {
        const c = id ? courses.get(id) : undefined;
        return str(locale === "bn" && c?.title_bn ? c.title_bn : c?.title) || str(c?.code);
      },
      teacher: (id) => (id ? faculty.get(id) : undefined),
      teacherInitial: (id) => str(id ? faculty.get(id)?.initial : ""),
      room: (id) => {
        const r = id ? rooms.get(id) : undefined;
        return r ? `${str(buildings.get(str(r.building_id))?.code)}: ${str(r.number)}` : "";
      },
      section: (id) => {
        const s = id ? sections.get(id) : undefined;
        return s ? `${str(batches.get(str(s.batch_id))?.code)}-${str(s.name)}` : "";
      },
      labGroup: (id) => str(id ? labs.get(id)?.name : ""),
      batchOfSection: (id) => (id ? str(sections.get(id)?.batch_id) || null : null),
    };

    const semester = live(local?.semesters).find((s) => s.is_active === true);
    const semesterId = str(semester?.id);
    const versions = live(local?.routine_versions) as unknown as Version[];
    const extra: ExtraEnrolment[] = live(local?.extra_enrolments).map((e) => ({
      course_id: str(e.course_id),
      section_id: str(e.section_id),
      lab_group_id: e.lab_group_id ? str(e.lab_group_id) : null,
    }));
    const data: RoutineData | null =
      local && semesterId
        ? {
            semesterId,
            versions,
            slots: live(local.class_slots) as unknown as ClassSlotRow[],
            timeSlots: live(local.time_slots).filter(
              (s) => s.semester_id === semesterId,
            ) as unknown as TimeSlotRow[],
            exceptions: live(local.class_exceptions) as unknown as ExceptionRow[],
            calendar: live(local.calendar_days) as unknown as CalendarDayRow[],
            workingDays: workingKey.split(",").map(Number),
          }
        : null;
    const own: Student | null = profile?.section_id
      ? {
          batchId: profile.batch_id,
          sectionId: profile.section_id,
          labGroupId: profile.lab_group_id,
          extra,
        }
      : null;

    const searchItems: SearchItem[] = [
      ...[...faculty.values()].map((f) => ({
        kind: "teacher" as const,
        id: str(f.id),
        label: str(f.initial),
        detail: [str(f.full_name), str(f.designation)].filter(Boolean).join(" · "),
      })),
      ...[...courses.values()].map((c) => ({
        kind: "course" as const,
        id: str(c.id),
        label: str(c.code),
        detail: [str(c.title), str(c.title_bn)].filter(Boolean).join(" · "),
      })),
      ...[...rooms.values()].map((r) => ({
        kind: "room" as const,
        id: str(r.id),
        label: names.room(str(r.id)),
        detail: str(r.type),
      })),
      ...[...sections.values()].map((s) => ({
        kind: "section" as const,
        id: str(s.id),
        label: names.section(str(s.id)),
        detail: "",
      })),
    ];

    return {
      loaded: Boolean(local),
      semester,
      data,
      versions,
      events: live(local?.academic_events) as unknown as AcademicEventRow[],
      notices: live(local?.notices),
      extra,
      own,
      names,
      searchItems,
    };
  }, [local, locale, workingKey, profile]);
}
