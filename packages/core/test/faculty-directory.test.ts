/** FAC-1, FAC-2, N-5 helpers; routine parts on the Fall 2026 V5 fixture (263-A Lab A1). */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { ClassSlotRow, RoutineData, Student } from "../src/routine/compute";
import {
  courseSections,
  directoryList,
  emailLink,
  phoneLink,
  teachesStudent,
  type DirectoryRow,
} from "../src/faculty/directory";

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
const a1: Student = { batchId: "b263", sectionId: "263-A", labGroupId: "263-A/A1" };
const WED = "2026-11-25";

describe("directory (FAC-2)", () => {
  const row = (over: Partial<DirectoryRow>): DirectoryRow => ({
    id: Math.random().toString(36),
    initial: "X",
    full_name: null,
    designation: null,
    department: "NFE",
    is_guest: false,
    status: "active",
    ...over,
  });
  const rows = [
    row({ id: "damr", initial: "DAMR", full_name: "Abdul Malek Rahman", designation: "Professor" }),
    row({ id: "dnu", initial: "DNU", full_name: "Dilruba Nur", designation: "Lecturer" }),
    row({ id: "ni", initial: "NI", full_name: "Nazmul Islam", department: "ITM", is_guest: true }),
    row({ id: "left", initial: "OLD", full_name: "Aaron Left", status: "left" }),
    row({
      id: "gone",
      initial: "DEL",
      full_name: "Aa Deleted",
      deleted_at: "2026-11-01T00:00:00Z",
    }),
  ];

  it("lists home teachers by name, then guests, without those who left", () => {
    expect(directoryList(rows).map((r) => r.id)).toEqual(["damr", "dnu", "ni"]);
  });

  it("finds by initial first, then name, then any word", () => {
    expect(directoryList(rows, "dnu").map((r) => r.id)).toEqual(["dnu"]);
    expect(directoryList(rows, "d").map((r) => r.id)).toEqual(["damr", "dnu"]);
    expect(directoryList(rows, "nazmul").map((r) => r.id)).toEqual(["ni"]);
    expect(directoryList(rows, "malek prof").map((r) => r.id)).toEqual(["damr"]);
    expect(directoryList(rows, "itm").map((r) => r.id)).toEqual(["ni"]);
    expect(directoryList(rows, "zzz")).toEqual([]);
  });
});

describe("teacher and course screens (FAC-1, N-5)", () => {
  it("finds which of the student's classes a teacher takes", () => {
    const lab = fixture.classes.find(
      (c) => c.batch === "263" && c.section === "A" && c.labGroup === "A1" && c.day === 4,
    )!;
    const mine = teachesStudent(data, a1, lab.facultyInitial, WED);
    expect(mine.some((m) => m.day === 4 && m.item.slot.course_id === lab.courseCode)).toBe(true);
    for (const m of mine) {
      expect(m.item.slot.section_id).toBe("263-A");
      expect([null, "263-A/A1"]).toContain(m.item.slot.lab_group_id);
    }
    expect(teachesStudent(data, { ...a1, sectionId: "999-Z" }, lab.facultyInitial, WED)).toEqual(
      [],
    );
  });

  it("lists the sections of a course with their teachers and lab groups", () => {
    const code = fixture.classes.find((c) => c.batch === "263" && c.labGroup)!.courseCode;
    const list = courseSections(data, code, WED, (id) => id);
    const expected = new Set(
      fixture.classes.filter((c) => c.courseCode === code).map((c) => `${c.batch}-${c.section}`),
    );
    expect(list.map((s) => s.sectionId)).toEqual([...expected].sort());
    const a = list.find((s) => s.sectionId === "263-A");
    if (a) {
      expect(a.labGroupIds.every((g) => g.startsWith("263-A/"))).toBe(true);
      expect(a.facultyIds.length).toBeGreaterThan(0);
      expect(a.classesPerWeek).toBe(
        fixture.classes.filter(
          (c) => c.courseCode === code && c.batch === "263" && c.section === "A",
        ).length,
      );
    }
    expect(courseSections({ ...data, versions: [] }, code, WED, (id) => id)).toEqual([]);
  });
});

describe("contact links", () => {
  it("builds tel and mailto links and refuses junk", () => {
    expect(phoneLink("+880 1711-000000")).toBe("tel:+8801711000000");
    expect(phoneLink("01711 000 000")).toBe("tel:01711000000");
    expect(phoneLink("")).toBeNull();
    expect(phoneLink(null)).toBeNull();
    expect(phoneLink("ext")).toBeNull();
    expect(emailLink(" damr@diu.edu.bd ")).toBe("mailto:damr@diu.edu.bd");
    expect(emailLink("not an email")).toBeNull();
    expect(emailLink(null)).toBeNull();
  });
});
