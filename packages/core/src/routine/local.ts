/**
 * Local routine data in the shapes the routine functions expect, plus name
 * lookups (course title, teacher initial, "AB-1: 304", "263-A"). Built from
 * the synced tables on the phone (SQLite) and on the web (IndexedDB), so both
 * show the same thing (SYNC-1: local only).
 */
import type { SectionCrRow } from "../academics/feed";
import type { FeatureFlagRow } from "../cr/requests";
import type { Locale } from "../i18n";
import type {
  CalendarDayRow,
  ClassSlotRow,
  ExceptionRow,
  ExtraEnrolment,
  RoutineData,
  Student,
  TimeSlotRow,
  VersionRowLite,
} from "./compute";
import type { AcademicEventRow } from "./home";
import type { SearchItem } from "./student";
import type { Row } from "../sync/engine";

/** The synced tables `buildRoutineLocal` reads. */
export const ROUTINE_TABLES = [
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
  "departments",
  "section_crs",
  "feature_flags",
] as const;

export type RoutineTable = (typeof ROUTINE_TABLES)[number];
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
  /** Batch code ("263"). */
  batch: (id: string | null | undefined) => string;
  /** "263-A" for a section-wide class, "263-A1" for a lab group's session (mockup 4). */
  slotGroup: (slot: { section_id: string; lab_group_id: string | null }) => string;
  /** Full department name from its code; the home department in the user's language. */
  department: (code: string | null | undefined) => string;
}

export interface RoomInfo {
  id: string;
  /** "AB-1: 304" */
  label: string;
  /** Building code, "AB-1". */
  building: string;
  buildingName: string;
  number: string;
  floor: number | null;
  type: "classroom" | "lab" | "gym" | "other";
  capacity: number | null;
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
  /** A teacher's own classes across sections (FAC-3), or null. */
  teaching: Student | null;
  /** Whose routine Home, Routine, reminders and calendar export show: `own ?? teaching`. */
  viewer: Student | null;
  names: Names;
  /** `faculty_directory` rows (contacts already filtered by visibility). */
  faculty: Row[];
  /** CR names per section (`section_crs` view); phone only for the user's own section. */
  sectionCrs: SectionCrRow[];
  /** `feature_flags` rows (see `featureOn`). */
  flags: FeatureFlagRow[];
  /** Active lab groups of a section, A–Z. */
  labGroupsOf: (sectionId: string | null | undefined) => { id: string; name: string }[];
  /** Every room as "AB-1: 304", A–Z. */
  roomList: { id: string; label: string }[];
  /** Active rooms with their building and details, in `roomList` order. */
  rooms: RoomInfo[];
  searchItems: SearchItem[];
}

export interface RoutineLocalContext {
  locale: Locale;
  /** `week.working_days`. */
  workingDays: readonly number[];
  /** The home department (`department` setting): code and name in the user's language. */
  homeCode: string;
  homeName: string;
  /** The signed-in user's class, or null (guest, not chosen, faculty). */
  profile: {
    /** The account id; a teacher always sees their own posts. */
    id?: string | null;
    batch_id: string | null;
    section_id: string | null;
    lab_group_id: string | null;
    /** A faculty account linked to a teacher gets `teaching` (FAC-3). */
    account_type?: string | null;
    faculty_id?: string | null;
  } | null;
}

/** Everything the student screens need from the local tables (null tables = not loaded yet). */
export function buildRoutineLocal(
  local: Record<RoutineTable, Row[]> | null,
  ctx: RoutineLocalContext,
): RoutineLocal {
  const { locale, profile, homeCode, homeName } = ctx;
  const workingKey = ctx.workingDays.join(",");
  {
    const courses = byId(local?.courses);
    const faculty = byId(local?.faculty_directory);
    const rooms = byId(local?.rooms);
    const buildings = byId(local?.buildings);
    const batches = byId(local?.batches);
    const sections = byId(local?.sections);
    const labs = byId(local?.lab_groups);
    const departments = new Map(
      live(local?.departments).map((d) => [str(d.code).toUpperCase(), d]),
    );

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
      batch: (id) => str(id ? batches.get(id)?.code : ""),
      slotGroup: (slot) => {
        if (!slot.lab_group_id) return names.section(slot.section_id);
        const batch = str(batches.get(str(sections.get(slot.section_id)?.batch_id))?.code);
        return `${batch}-${names.labGroup(slot.lab_group_id)}`;
      },
      department: (code) => {
        const c = str(code).toUpperCase();
        if (!c) return "";
        if (c === homeCode.toUpperCase()) return homeName;
        return str(departments.get(c)?.name) || c;
      },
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

    const facultyId =
      profile?.account_type === "faculty" && profile.faculty_id ? profile.faculty_id : null;
    let teaching: Student | null = null;
    if (facultyId && data) {
      const published = new Set(
        versions
          .filter((v) => v.status === "published" && v.semester_id === semesterId)
          .map((v) => v.id),
      );
      const taught = new Map<string, { sectionId: string; courseId: string }>();
      const labGroups = new Set<string>();
      for (const s of data.slots) {
        if (s.faculty_id !== facultyId || !published.has(s.version_id)) continue;
        if (s.lab_group_id) labGroups.add(s.lab_group_id);
        taught.set(`${s.section_id}|${s.course_id}`, {
          sectionId: s.section_id,
          courseId: s.course_id,
        });
      }
      teaching = {
        batchId: null,
        sectionId: "",
        labGroupId: null,
        teacher: {
          facultyId,
          batchOfSection: Object.fromEntries(
            [...sections.values()].map((x) => [str(x.id), str(x.batch_id)]),
          ),
          taught: [...taught.values()],
          labGroups: [...labGroups],
          userId: profile?.id ?? null,
        },
      };
    }

    const num = (v: unknown) => (typeof v === "number" ? v : null);
    const roomInfos: RoomInfo[] = [...rooms.values()]
      .filter((r) => r.is_active !== false)
      .map((r) => {
        const b = buildings.get(str(r.building_id));
        return {
          id: str(r.id),
          label: names.room(str(r.id)),
          building: str(b?.code),
          buildingName: str(b?.name),
          number: str(r.number),
          floor: num(r.floor),
          type: (str(r.type) || "classroom") as RoomInfo["type"],
          capacity: num(r.capacity),
        };
      })
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));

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
      teaching,
      viewer: own ?? teaching,
      names,
      faculty: [...faculty.values()],
      sectionCrs: live(local?.section_crs) as unknown as SectionCrRow[],
      flags: (local?.feature_flags ?? []) as unknown as FeatureFlagRow[],
      labGroupsOf: (sectionId) =>
        [...labs.values()]
          .filter((g) => sectionId && g.section_id === sectionId && g.status === "active")
          .map((g) => ({ id: str(g.id), name: str(g.name) }))
          .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })),
      roomList: roomInfos.map((r) => ({ id: r.id, label: r.label })),
      rooms: roomInfos,
      searchItems,
    };
  }
}
