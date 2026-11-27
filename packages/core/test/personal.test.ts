import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { ClassSlotRow, RoutineData, Student } from "../src/routine/compute";
import {
  attendanceFor,
  attendanceId,
  attendanceRow,
  canMark,
  courseAttendance,
  pastClasses,
  type AttendanceRecord,
} from "../src/personal/attendance";
import { noteForm, noteHeading, notesList, studentCourseIds } from "../src/personal/notes";

interface FixtureClass {
  day: number;
  slot: number;
  span: number;
  batch: string;
  section: string;
  sectionLabel: string;
  courseCode: string;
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
  workingDays: [0, 1, 2, 3, 4, 5],
};
const a1: Student = { batchId: "263", sectionId: "263-A", labGroupId: "263-A/A1", extra: [] };
const U = "11111111-1111-4111-8111-111111111111";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("attendance (ME-2)", () => {
  it("gives one fixed, valid id per student, class and date", () => {
    const id = attendanceId(U, "slot-1", "2026-11-25");
    expect(id).toMatch(UUID);
    expect(attendanceId(U, "slot-1", "2026-11-25")).toBe(id);
    expect(attendanceId(U, "slot-1", "2026-11-26")).not.toBe(id);
    expect(attendanceId(U, "slot-2", "2026-11-25")).not.toBe(id);
  });

  it("builds a valid row for a class and for a makeup", () => {
    const S = "22222222-2222-4222-8222-222222222222";
    const K = "33333333-3333-4333-8333-333333333333";
    const row = attendanceFor(
      U,
      { classSlotId: S, exceptionId: null, courseId: K, status: "normal" },
      "2026-11-25",
      "attended",
    );
    expect(attendanceRow.safeParse(row).success).toBe(true);
    expect(row).toMatchObject({ class_slot_id: S, exception_id: null, deleted_at: null });
    const makeup = attendanceFor(
      U,
      { classSlotId: null, exceptionId: S, courseId: K, status: "makeup" },
      "2026-11-25",
      "missed",
    );
    expect(makeup).toMatchObject({ class_slot_id: null, exception_id: S });
    expect(attendanceRow.safeParse(makeup).success).toBe(true);
  });

  it("only marks the student's own classes that took place", () => {
    const own = { sectionId: "263-A", labGroupId: null, courseId: "X", status: "normal" as const };
    expect(canMark(own, a1, "2026-11-25", "2026-11-25")).toBe(true);
    expect(canMark(own, a1, "2026-11-26", "2026-11-25")).toBe(false);
    expect(canMark({ ...own, status: "cancelled" }, a1, "2026-11-24", "2026-11-25")).toBe(false);
    expect(canMark({ ...own, labGroupId: "263-A/A2" }, a1, "2026-11-24", "2026-11-25")).toBe(false);
    expect(canMark({ ...own, sectionId: "263-B" }, a1, "2026-11-24", "2026-11-25")).toBe(false);
    expect(canMark(own, null, "2026-11-24", "2026-11-25")).toBe(false);
    const extra = { ...a1, extra: [{ course_id: "X", section_id: "263-B", lab_group_id: null }] };
    expect(canMark({ ...own, sectionId: "263-B" }, extra, "2026-11-24", "2026-11-25")).toBe(true);
  });

  it("lists past classes with marks and counts per course", () => {
    // Week of 21–26 Nov 2026 (Sat–Thu).
    const all = pastClasses(data, a1, [], "2026-11-21", "2026-11-27");
    const expected = fixture.classes.filter(
      (c) => c.batch === "263" && c.section === "A" && (!c.labGroup || c.labGroup === "A1"),
    );
    expect(all).toHaveLength(expected.length);
    expect(all[0]!.date >= all[all.length - 1]!.date).toBe(true);

    const first = all[all.length - 1]!;
    const second = all.find((p) => p.entry.courseId === first.entry.courseId && p !== first);
    const records: AttendanceRecord[] = [
      { ...attendanceFor(U, first.entry, first.date, "attended"), deleted_at: null },
      ...(second
        ? [{ ...attendanceFor(U, second.entry, second.date, "missed"), deleted_at: null }]
        : []),
      // A removed mark does not count.
      {
        ...attendanceFor(U, all[0]!.entry, all[0]!.date, "attended"),
        deleted_at: "2026-11-27T00:00:00Z",
      },
    ];
    const marked = pastClasses(data, a1, records, "2026-11-21", "2026-11-27");
    const course = courseAttendance(marked).find((c) => c.courseId === first.entry.courseId)!;
    expect(course.attended).toBe(1);
    expect(course.missed).toBe(second ? 1 : 0);
    expect(course.percent).toBe(second ? 50 : 100);
    expect(course.attended + course.missed + course.unmarked).toBe(
      all.filter((p) => p.entry.courseId === first.entry.courseId).length,
    );
    const only = pastClasses(data, a1, [], "2026-11-21", "2026-11-27", first.entry.courseId);
    expect(only.every((p) => p.entry.courseId === first.entry.courseId)).toBe(true);
  });

  it("leaves out cancelled classes", () => {
    const all = pastClasses(data, a1, [], "2026-11-25", "2026-11-25");
    const target = all[0]!;
    const withCancel = pastClasses(
      {
        ...data,
        exceptions: [
          {
            id: "x",
            class_slot_id: target.entry.classSlotId,
            section_id: "263-A",
            lab_group_id: null,
            date: "2026-11-25",
            type: "cancelled",
            course_id: null,
            faculty_id: null,
            new_date: null,
            new_time_slot_id: null,
            new_start: null,
            new_end: null,
            new_room_id: null,
            note: null,
          },
        ],
      },
      a1,
      [],
      "2026-11-25",
      "2026-11-25",
    );
    expect(withCancel).toHaveLength(all.length - 1);
  });
});

describe("notes (ME-3)", () => {
  it("needs a title or text and trims the title", () => {
    expect(noteForm.parse({ course_id: null, title: "  Lab 2 ", body: "" })).toEqual({
      course_id: null,
      title: "Lab 2",
      body: "",
    });
    const empty = noteForm.safeParse({ course_id: null, title: " ", body: "  " });
    expect(empty.success).toBe(false);
    expect(empty.error?.issues[0]?.message).toBe("nt.err.empty");
    expect(noteForm.parse({ course_id: null, title: "", body: "text" }).title).toBeNull();
  });

  it("lists live notes newest first, by course", () => {
    const n = (id: string, course: string | null, at: string, deleted = false) => ({
      id,
      user_id: U,
      course_id: course,
      title: null,
      body: id,
      updated_at: at,
      deleted_at: deleted ? at : null,
    });
    const rows = [
      n("a", "K1", "2026-11-20"),
      n("b", null, "2026-11-22"),
      n("c", "K1", "2026-11-23"),
      n("d", "K1", "2026-11-24", true),
    ];
    expect(notesList(rows).map((r) => r.id)).toEqual(["c", "b", "a"]);
    expect(notesList(rows, "K1").map((r) => r.id)).toEqual(["c", "a"]);
    expect(notesList(rows, null).map((r) => r.id)).toEqual(["b"]);
    expect(noteHeading({ title: null, body: "\nFirst line\nsecond" })).toBe("First line");
    expect(noteHeading({ title: "T", body: "x" })).toBe("T");
  });

  it("lists the student's courses", () => {
    const ids = studentCourseIds(data, a1, "2026-11-25");
    const expected = new Set(
      fixture.classes
        .filter(
          (c) => c.batch === "263" && c.section === "A" && (!c.labGroup || c.labGroup === "A1"),
        )
        .map((c) => c.courseCode),
    );
    expect(new Set(ids)).toEqual(expected);
  });
});
