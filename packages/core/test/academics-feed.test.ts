/** AC-1…3, NT-1, CR-5: feeds, CRs, post targets, forms, and class-change helpers. */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  academicEventForm,
  adminNoticeForm,
  academicLists,
  crsOf,
  noticeForm,
  noticesFor,
  postTargets,
  type NoticeRow,
  type SectionCrRow,
} from "../src/academics/feed";
import type { ClassSlotRow, RoutineData, Student, VersionRowLite } from "../src/routine/compute";
import type { AcademicEventRow } from "../src/routine/home";
import { freeRoomsAt, sectionClassesOn } from "../src/routine/student";

const a1: Student = {
  batchId: "b263",
  sectionId: "263-A",
  labGroupId: "263-A/A1",
  extra: [{ section_id: "262-B", course_id: "X", lab_group_id: null }],
};
const NOW = "2026-11-21T10:00:00Z";
const U = "11111111-1111-4111-8111-111111111111";
const U2 = "22222222-2222-4222-8222-222222222222";

describe("notices (NT-1)", () => {
  const n = (over: Partial<NoticeRow>): NoticeRow => ({
    id: Math.random().toString(36),
    title: "T",
    body: "B",
    scope: "section",
    batch_id: null,
    section_id: "263-A",
    lab_group_id: null,
    course_id: null,
    pinned: false,
    author_role: "cr",
    published_at: "2026-11-20T10:00:00Z",
    expires_at: null,
    ...over,
  });
  const rows = [
    n({ id: "dept", scope: "department", section_id: null, published_at: "2026-11-19T00:00:00Z" }),
    n({ id: "batch", scope: "batch", section_id: null, batch_id: "b263" }),
    n({ id: "otherBatch", scope: "batch", section_id: null, batch_id: "b262" }),
    n({ id: "sec" }),
    n({ id: "otherSec", section_id: "263-B" }),
    n({ id: "lab", scope: "lab_group", lab_group_id: "263-A/A1" }),
    n({ id: "otherLab", scope: "lab_group", lab_group_id: "263-A/A2" }),
    n({ id: "course", scope: "course", course_id: "C1" }),
    n({ id: "retake", scope: "course", section_id: "262-B", course_id: "X" }),
    n({ id: "retakeOther", scope: "course", section_id: "262-B", course_id: "Y" }),
    n({ id: "expired", expires_at: "2026-11-21T09:00:00Z" }),
    n({ id: "deleted", deleted_at: "2026-11-20T11:00:00Z" }),
    n({ id: "pinned", pinned: true, published_at: "2026-11-01T00:00:00Z" }),
  ];

  it("shows only the student's notices, pinned first then newest", () => {
    const ids = noticesFor(rows, a1, NOW).map((x) => x.id);
    expect(ids[0]).toBe("pinned");
    expect(ids.at(-1)).toBe("dept");
    expect(new Set(ids)).toEqual(
      new Set(["pinned", "dept", "batch", "sec", "lab", "course", "retake"]),
    );
  });

  it("shows a teacher only notices about their own courses and lab groups", () => {
    const teacher: Student = {
      batchId: null,
      sectionId: "",
      labGroupId: null,
      teacher: {
        facultyId: "F",
        batchOfSection: { "263-A": "b263" },
        taught: [{ sectionId: "263-A", courseId: "C1" }],
        labGroups: ["263-A/A2"],
      },
    };
    const extra = [
      n({ id: "otherCourse", scope: "course", course_id: "C2" }),
      n({ id: "labOwnCourse", scope: "lab_group", lab_group_id: "263-A/A1", course_id: "C1" }),
    ];
    const ids = noticesFor([...rows, ...extra], teacher, NOW).map((x) => x.id);
    expect(new Set(ids)).toEqual(new Set(["dept", "course", "otherLab", "labOwnCourse"]));
  });
});

describe("academics lists (AC-1)", () => {
  const ev = (over: Partial<AcademicEventRow>): AcademicEventRow => ({
    id: Math.random().toString(36),
    section_id: "263-A",
    lab_group_id: null,
    course_id: "C1",
    kind: "quiz",
    title: "Quiz",
    date: "2026-11-25",
    start_time: null,
    end_time: null,
    in_class_time: true,
    room_id: null,
    ...over,
  });
  it("splits quizzes & labs, mid & final and deadlines, upcoming only", () => {
    const l = academicLists(
      [
        ev({ id: "q2", date: "2026-11-28" }),
        ev({ id: "q1", kind: "lab_exam", lab_group_id: "263-A/A1" }),
        ev({ id: "qOther", lab_group_id: "263-A/A2" }),
        ev({ id: "mid", kind: "mid" }),
        ev({ id: "hw", kind: "assignment" }),
        ev({ id: "misc", kind: "other" }),
        ev({ id: "pres", kind: "presentation", date: "2026-11-30" }),
        ev({ id: "old", date: "2026-11-01" }),
        ev({ id: "retake", section_id: "262-B", course_id: "X", kind: "final" }),
      ],
      a1,
      "2026-11-21",
    );
    expect(l.quizzesLabs.map((e) => e.id)).toEqual(["q1", "q2", "pres"]);
    expect(l.midFinal.map((e) => e.id)).toEqual(["mid", "retake"]);
    expect(l.deadlines.map((e) => e.id)).toEqual(["hw", "misc"]);
  });
});

describe("CRs and post targets (AC-3, CR-5)", () => {
  const crs: SectionCrRow[] = [
    { section_id: "263-A", semester_id: "f26", user_id: U, full_name: "Rafi" },
    { section_id: "263-A", semester_id: "s26", user_id: U2, full_name: "Old" },
    { section_id: "263-B", semester_id: "f26", user_id: U2, full_name: "Mim", deleted_at: "x" },
  ];
  const versions: VersionRowLite[] = [
    { id: "v1", semester_id: "f26", status: "published", effective_from: null, published_at: "x" },
    { id: "d", semester_id: "f26", status: "draft", effective_from: null, published_at: null },
  ];
  const slot = (over: Partial<ClassSlotRow>): ClassSlotRow => ({
    id: Math.random().toString(36),
    version_id: "v1",
    section_id: "263-C",
    lab_group_id: null,
    course_id: "C1",
    section_label: "C",
    faculty_id: "F1",
    room_id: null,
    day: 0,
    time_slot_id: "ts1",
    span: 1,
    note: null,
    ...over,
  });

  it("lists this semester's CRs of a section", () => {
    expect(crsOf(crs, "263-A", "f26").map((c) => c.full_name)).toEqual(["Rafi"]);
    expect(crsOf(crs, "263-B", "f26")).toEqual([]);
  });

  it("offers CR sections and the sections a teacher teaches in published versions", () => {
    const base = { semesterId: "f26", sectionCrs: crs, versions, slots: [] as ClassSlotRow[] };
    expect(postTargets({ ...base, userId: U, facultyId: null })).toEqual([
      { sectionId: "263-A", role: "cr" },
    ]);
    expect(postTargets({ ...base, userId: U2, facultyId: null })).toEqual([]);
    const slots = [
      slot({}),
      slot({ section_id: "263-A" }),
      slot({ section_id: "263-D", version_id: "d" }),
      slot({ section_id: "263-E", faculty_id: "F2" }),
    ];
    expect(postTargets({ ...base, slots, userId: U, facultyId: "F1" })).toEqual([
      { sectionId: "263-A", role: "cr" },
      { sectionId: "263-C", role: "faculty" },
    ]);
    expect(postTargets({ ...base, userId: null, facultyId: "F1" })).toEqual([]);
  });
});

describe("post forms (N-6)", () => {
  it("builds a notice row for the chosen target", () => {
    const base = {
      section_id: U,
      target: "section",
      lab_group_id: U2,
      course_id: U2,
      title: " Hi ",
      body: "Body",
    };
    expect(noticeForm.parse(base)).toEqual({
      scope: "section",
      section_id: U,
      lab_group_id: null,
      course_id: null,
      title: "Hi",
      body: "Body",
    });
    expect(noticeForm.parse({ ...base, target: "lab_group" })).toMatchObject({
      lab_group_id: U2,
      course_id: null,
    });
    expect(
      noticeForm.safeParse({ ...base, target: "course", course_id: "" }).error?.issues[0]?.message,
    ).toBe("course");
    expect(noticeForm.safeParse({ ...base, title: "  " }).error?.issues[0]?.message).toBe("title");
  });

  it("checks an exam or deadline", () => {
    const base = {
      section_id: U,
      kind: "quiz",
      title: "Quiz 2",
      course_id: U2,
      lab_group_id: "",
      date: "2026-11-30",
      in_class_time: true,
      start_time: "10:00",
      end_time: "11:00",
      room_id: "",
      syllabus: " Ch 1-3 ",
      note: "",
    };
    expect(academicEventForm.parse(base)).toMatchObject({
      start_time: null,
      end_time: null,
      syllabus: "Ch 1-3",
      note: null,
      lab_group_id: null,
    });
    const timed = { ...base, in_class_time: false };
    expect(academicEventForm.parse(timed)).toMatchObject({
      start_time: "10:00",
      end_time: "11:00",
    });
    expect(academicEventForm.safeParse({ ...timed, end_time: "09:00" }).success).toBe(false);
    expect(academicEventForm.safeParse({ ...timed, start_time: "" }).success).toBe(false);
    expect(academicEventForm.safeParse({ ...base, kind: "party" }).success).toBe(false);
  });
});

// ---------------------------------------------------------------- class-change helpers on the fixture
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

describe("class changes (CR-5)", () => {
  it("lists every class of the section that day, all lab groups included", () => {
    const items = sectionClassesOn(data, "263-A", WED);
    const expected = fixture.classes.filter(
      (c) => c.batch === "263" && c.section === "A" && c.day === 4,
    );
    expect(items).toHaveLength(expected.length);
    expect(items.some((i) => i.slot.lab_group_id === "263-A/A2")).toBe(true);
    expect(sectionClassesOn(data, "263-A", "2026-11-27")).toEqual([]);
  });

  it("suggests rooms free in the slot, counting posted room changes", () => {
    const wedSlot1 = fixture.classes.filter((c) => c.day === 4 && c.slot === 1);
    const used = new Set(wedSlot1.map((c) => `${c.building}:${c.room}`));
    const all = [...new Set(fixture.classes.map((c) => `${c.building}:${c.room}`))];
    const free = freeRoomsAt(data, WED, "ts1", all);
    expect(free.some((r) => used.has(r))).toBe(false);
    expect(free.length).toBe(all.length - used.size);
    const taken = free[0]!;
    const withChange = freeRoomsAt(
      {
        ...data,
        exceptions: [
          {
            id: "x",
            class_slot_id: slots.find((s) => s.day === 4 && s.time_slot_id === "ts1")!.id,
            section_id: "263-A",
            lab_group_id: null,
            date: WED,
            type: "room_change",
            course_id: null,
            faculty_id: null,
            new_date: null,
            new_time_slot_id: null,
            new_start: null,
            new_end: null,
            new_room_id: taken,
            note: null,
          },
        ],
      },
      WED,
      "ts1",
      all,
    );
    expect(withChange).not.toContain(taken);
  });
});

describe("admin notices (A-11)", () => {
  const base = {
    scope: "department",
    batch_id: U,
    section_id: U,
    lab_group_id: U2,
    course_id: U2,
    title: " Eid holiday ",
    body: "Classes resume on Sunday.",
    pinned: "on",
    expires_on: "2026-12-01",
  };
  it("keeps only the ids the scope needs", () => {
    expect(adminNoticeForm.parse(base)).toMatchObject({
      scope: "department",
      batch_id: null,
      section_id: null,
      lab_group_id: null,
      course_id: null,
      title: "Eid holiday",
      pinned: true,
      expires_at: "2026-12-01T23:59:59+06:00",
    });
    expect(adminNoticeForm.parse({ ...base, scope: "batch" })).toMatchObject({
      batch_id: U,
      section_id: null,
    });
    expect(adminNoticeForm.parse({ ...base, scope: "lab_group" })).toMatchObject({
      lab_group_id: U2,
      section_id: null,
    });
    expect(adminNoticeForm.parse({ ...base, scope: "course" })).toMatchObject({
      section_id: U,
      course_id: U2,
    });
    expect(adminNoticeForm.parse({ ...base, pinned: undefined, expires_on: "" })).toMatchObject({
      pinned: false,
      expires_at: null,
    });
  });
  it("asks for what the scope needs", () => {
    const code = (over: object) =>
      adminNoticeForm.safeParse({ ...base, ...over }).error?.issues[0]?.message;
    expect(code({ scope: "batch", batch_id: "" })).toBe("batch");
    expect(code({ scope: "section", section_id: "" })).toBe("section");
    expect(code({ scope: "lab_group", lab_group_id: "" })).toBe("labGroup");
    expect(code({ scope: "course", course_id: "" })).toBe("course");
    expect(code({ body: "" })).toBe("body");
    expect(code({ expires_on: "1 Dec" })).toBe("date");
  });
});
