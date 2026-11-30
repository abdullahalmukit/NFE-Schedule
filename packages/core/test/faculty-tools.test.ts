/** FAC-3 teacher routine, quick alert and own contact form, on the Fall 2026 V5 fixture. */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { eventForStudent, noticesFor, type NoticeRow } from "../src/academics/feed";
import type { AcademicEventRow } from "../src/routine/home";
import { quickAlertClasses, quickCancelRow, quickLateNotice } from "../src/faculty/quick-alert";
import { facultySelfForm, facultySelfValues } from "../src/faculty/self";
import {
  routineFor,
  type CalendarDayRow,
  type ClassSlotRow,
  type ExceptionRow,
  type RoutineData,
  type Student,
} from "../src/routine/compute";
import type { Names } from "../src/routine/local";

interface FixtureClass {
  batch: string;
  section: string;
  day: number;
  slot: number;
  span: number;
  courseCode: string;
  sectionLabel: string;
  labGroup: string | null;
  facultyInitial: string;
  building: string;
  room: string;
}
const fixture = JSON.parse(
  readFileSync(
    fileURLToPath(new URL("../../../fixtures/routine-fall-2026-v5.expected.json", import.meta.url)),
    "utf8",
  ),
) as { classes: FixtureClass[]; timeSlots: { position: number; start: string; end: string }[] };

const slots: ClassSlotRow[] = fixture.classes.map((c, i) => ({
  id: `c${i}`,
  version_id: "v5",
  section_id: `${c.batch}-${c.section}`,
  lab_group_id: c.labGroup ? `${c.batch}-${c.section}/${c.labGroup}` : null,
  course_id: c.courseCode,
  section_label: c.sectionLabel,
  faculty_id: c.facultyInitial,
  room_id: `${c.building}:${c.room}`,
  day: c.day,
  time_slot_id: `ts${c.slot}`,
  span: c.span,
  note: null,
}));
const data: RoutineData = {
  semesterId: "fall26",
  versions: [
    {
      id: "v5",
      semester_id: "fall26",
      status: "published",
      effective_from: "2026-11-01",
      published_at: "2026-10-30T10:00:00Z",
    },
  ],
  slots,
  timeSlots: fixture.timeSlots.map((s) => ({
    id: `ts${s.position}`,
    position: s.position,
    start_time: `${s.start}:00`,
    end_time: `${s.end}:00`,
  })),
};
const WED = "2026-11-25";
const DAY = 4; // Wednesday (0 = Saturday)

// The teacher with the most Wednesday classes in more than one batch.
const byTeacher = new Map<string, ClassSlotRow[]>();
for (const s of slots.filter((x) => x.day === DAY)) {
  byTeacher.set(s.faculty_id!, [...(byTeacher.get(s.faculty_id!) ?? []), s]);
}
const [initial, wedSlots] = [...byTeacher.entries()]
  .filter(([, list]) => new Set(list.map((s) => s.section_id.split("-")[0])).size > 1)
  .sort((a, b) => b[1].length - a[1].length)[0]!;
const batchOf = (sectionId: string) => `b${sectionId.split("-")[0]}`;
const teacher: Student = {
  batchId: null,
  sectionId: "",
  labGroupId: null,
  teacher: {
    facultyId: initial,
    batchOfSection: Object.fromEntries(slots.map((s) => [s.section_id, batchOf(s.section_id)])),
    taught: wedSlots.map((s) => ({ sectionId: s.section_id, courseId: s.course_id })),
  },
};

const names = {
  courseCode: (id) => id ?? "",
  courseTitle: (id) => id ?? "",
  course: () => undefined,
  teacherInitial: (id) => id ?? "",
  teacher: () => undefined,
  room: (id) => id ?? "",
  section: (id) => id ?? "",
  labGroup: (id) => (id ? id.split("/")[1]! : ""),
  batchOfSection: () => null,
  batch: () => "",
  slotGroup: () => "",
  department: () => "",
} satisfies Names;

const exception = (over: Partial<ExceptionRow>): ExceptionRow => ({
  id: "x",
  class_slot_id: null,
  section_id: "",
  lab_group_id: null,
  date: WED,
  type: "cancelled",
  course_id: null,
  faculty_id: null,
  new_date: null,
  new_time_slot_id: null,
  new_start: null,
  new_end: null,
  new_room_id: null,
  note: null,
  ...over,
});

describe("teacher routine (FAC-3)", () => {
  it("lists the teacher's own classes in every section", () => {
    const r = routineFor(data, teacher, WED);
    expect(r.entries).toHaveLength(wedSlots.length);
    expect(r.entries.every((e) => e.facultyId === initial)).toBe(true);
    expect(new Set(r.entries.map((e) => e.sectionId)).size).toBeGreaterThan(1);
    expect(r.hiddenLabSessions).toBe(0);
  });

  it("is off on a department-wide holiday", () => {
    const calendar: CalendarDayRow[] = [
      { date: WED, end_date: null, type: "holiday", title: "Holiday", applies_to: null },
    ];
    const r = routineFor({ ...data, calendar }, teacher, WED);
    expect(r.off?.type).toBe("holiday");
    expect(r.entries).toEqual([]);
  });

  it("drops only the classes of a batch that has the day off", () => {
    const first = wedSlots[0]!;
    const batch = batchOf(first.section_id);
    const calendar: CalendarDayRow[] = [
      {
        date: WED,
        end_date: null,
        type: "exam_week",
        title: null,
        applies_to: { batch_ids: [batch] },
      },
    ];
    const r = routineFor({ ...data, calendar }, teacher, WED);
    expect(r.off).toBeNull();
    expect(r.entries.length).toBeGreaterThan(0);
    expect(r.entries.some((e) => batchOf(e.sectionId) === batch)).toBe(false);
  });

  it("follows cancellations and the teacher's makeup classes", () => {
    const first = wedSlots[0]!;
    const r = routineFor(
      {
        ...data,
        exceptions: [
          exception({ id: "x1", class_slot_id: first.id, section_id: first.section_id }),
          exception({
            id: "x2",
            type: "makeup",
            section_id: first.section_id,
            course_id: first.course_id,
            faculty_id: initial,
            new_start: "17:00",
            new_end: "18:00",
          }),
          exception({
            id: "x3",
            type: "makeup",
            section_id: first.section_id,
            course_id: first.course_id,
            faculty_id: "SOMEONE",
            new_start: "18:00",
            new_end: "19:00",
          }),
        ],
      },
      teacher,
      WED,
    );
    expect(r.entries.find((e) => e.classSlotId === first.id)?.status).toBe("cancelled");
    expect(r.entries.filter((e) => e.status === "makeup").map((e) => e.key)).toEqual(["x2"]);
  });

  it("shows exams of the teacher's own courses and sections", () => {
    const t = wedSlots[0]!;
    const ev = (over: Partial<AcademicEventRow>) =>
      ({
        section_id: t.section_id,
        course_id: t.course_id,
        lab_group_id: null,
        ...over,
      }) as AcademicEventRow;
    expect(eventForStudent(ev({}), teacher)).toBe(true);
    // Naming no course: for the section's students, not every teacher.
    expect(eventForStudent(ev({ course_id: null }), teacher)).toBe(false);
    expect(eventForStudent(ev({ course_id: "OTHER" }), teacher)).toBe(false);
    expect(eventForStudent(ev({ section_id: "999-Z" }), teacher)).toBe(false);
  });

  it("always shows the teacher's own exams", () => {
    const me: Student = { ...teacher, teacher: { ...teacher.teacher!, userId: "u-teacher" } };
    const ev = { section_id: "999-Z", course_id: null, lab_group_id: null } as AcademicEventRow;
    expect(eventForStudent({ ...ev, created_by: "u-teacher" }, me)).toBe(true);
    expect(eventForStudent({ ...ev, created_by: "someone" }, me)).toBe(false);
    // No account id known: no post counts as their own.
    expect(eventForStudent({ ...ev, created_by: null }, teacher)).toBe(false);
  });
});

describe("teacher notices (FAC-3)", () => {
  it("shows department notices and notices about the courses taught", () => {
    const sec = wedSlots[0]!.section_id;
    const notice = (id: string, over: Partial<NoticeRow>): NoticeRow => ({
      id,
      title: id,
      body: "",
      scope: "section",
      batch_id: null,
      section_id: null,
      lab_group_id: null,
      course_id: null,
      pinned: false,
      author_role: "cr",
      published_at: "2026-11-20T00:00:00Z",
      expires_at: null,
      ...over,
    });
    const list = noticesFor(
      [
        notice("dept", { scope: "department" }),
        notice("batch", { scope: "batch", batch_id: batchOf(sec) }),
        notice("otherBatch", { scope: "batch", batch_id: "b999" }),
        notice("section", { scope: "section", section_id: sec }),
        notice("lab", { scope: "lab_group", section_id: sec, lab_group_id: `${sec}/A1` }),
        notice("otherSection", { scope: "section", section_id: "999-Z" }),
        notice("ownCourse", {
          scope: "course",
          section_id: sec,
          course_id: wedSlots[0]!.course_id,
        }),
        notice("otherCourse", { scope: "course", section_id: sec, course_id: "OTHER" }),
      ],
      teacher,
      "2026-11-25T00:00:00Z",
    );
    expect(list.map((x) => x.id).sort()).toEqual(["dept", "ownCourse"]);
  });

  it("always shows the teacher's own notices", () => {
    const me: Student = { ...teacher, teacher: { ...teacher.teacher!, userId: "u-teacher" } };
    const sec = wedSlots[0]!.section_id;
    const row = (id: string, author: string | null): NoticeRow => ({
      id,
      title: id,
      body: "",
      scope: "section",
      batch_id: null,
      section_id: sec,
      lab_group_id: null,
      course_id: null,
      pinned: false,
      author_role: "faculty",
      author_id: author,
      published_at: "2026-11-20T00:00:00Z",
      expires_at: null,
    });
    const rows = [row("mine", "u-teacher"), row("cr", "u-cr")];
    expect(noticesFor(rows, me, "2026-11-25T00:00:00Z").map((x) => x.id)).toEqual(["mine"]);
    expect(noticesFor(rows, teacher, "2026-11-25T00:00:00Z")).toEqual([]);
  });
});

describe("quick alert (FAC-3, N-6)", () => {
  const all = routineFor(data, teacher, WED).entries;

  it("offers only classes not yet over and not cancelled", () => {
    expect(quickAlertClasses(data, teacher, WED, "00:00")).toHaveLength(all.length);
    const lastEnd = all[all.length - 1]!.end;
    expect(quickAlertClasses(data, teacher, WED, lastEnd)).toEqual([]);
    const student: Student = { batchId: "b263", sectionId: "263-A", labGroupId: null };
    expect(quickAlertClasses(data, student, WED, "00:00")).toEqual([]);
  });

  it("cancels an unchanged class of today", () => {
    const e = all[0]!;
    expect(quickCancelRow(e, WED, "u1")).toEqual({
      type: "cancelled",
      class_slot_id: e.classSlotId,
      section_id: e.sectionId,
      lab_group_id: e.labGroupId,
      date: WED,
      created_by: "u1",
    });
    expect(quickCancelRow({ ...e, status: "room_changed" }, WED, "u1")).toBeNull();
    expect(quickCancelRow({ ...e, classSlotId: null, status: "makeup" }, WED, "u1")).toBeNull();
  });

  it("writes the late notice in English and Bangla, for the class's group, until tonight", () => {
    const e = { ...all[0]!, start: "08:20", labGroupId: null };
    const n = quickLateNotice({ entry: e, date: WED, names, userId: "u1" });
    expect(n).toMatchObject({
      scope: "section",
      section_id: e.sectionId,
      author_role: "faculty",
      expires_at: `${WED}T23:59:59+06:00`,
    });
    expect(n.title).toBe(`${e.courseId} at 08:20: running 15 min late`);
    expect(n.body).toContain("১৫ মিনিট");
    const lab = quickLateNotice({
      entry: { ...e, labGroupId: "263-A/A1" },
      date: WED,
      names,
      userId: "u1",
    });
    expect(lab).toMatchObject({ scope: "lab_group", lab_group_id: "263-A/A1" });
  });
});

describe("own contact form (FAC-3)", () => {
  it("reads the current values", () => {
    expect(
      facultySelfValues({
        phone: "+8801711000000",
        office_room: null,
        consultation_hours: "Sun 10-12",
        contact_visibility: { email: true, phone: false, office_room: true },
      }),
    ).toEqual({
      phone: "+8801711000000",
      office_room: "",
      consultation_hours: "Sun 10-12",
      show_email: true,
      show_phone: false,
      show_office_room: true,
    });
  });

  it("saves contacts and visibility", () => {
    expect(
      facultySelfForm.parse({
        phone: "+880 1711-000000",
        office_room: " AB-1 304 ",
        consultation_hours: "",
        show_email: false,
        show_phone: true,
        show_office_room: true,
      }),
    ).toEqual({
      phone: "+8801711000000",
      office_room: "AB-1 304",
      consultation_hours: null,
      contact_visibility: { email: false, phone: true, office_room: true },
    });
  });

  it("rejects a bad phone", () => {
    const r = facultySelfForm.safeParse({
      ...facultySelfValues(null),
      phone: "12",
    });
    expect(r.success ? null : r.error.issues[0]?.message).toBe("phone");
  });
});
