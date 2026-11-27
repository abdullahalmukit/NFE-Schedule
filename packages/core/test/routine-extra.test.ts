import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { routineFor, type ClassSlotRow, type RoutineData } from "../src/routine/compute";
import { courseOfferings, extraEnrolmentRow, offeredCourseIds } from "../src/routine/extra";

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
};
const DATE = "2026-11-25";

// A course with lab-group sessions, taught in more than one section.
const labCourse = (() => {
  const bySection = new Map<string, Set<string>>();
  for (const c of fixture.classes.filter((x) => x.labGroup)) {
    const set = bySection.get(c.courseCode) ?? new Set<string>();
    set.add(`${c.batch}-${c.section}`);
    bySection.set(c.courseCode, set);
  }
  return [...bySection.entries()].find(([, s]) => s.size > 1)![0];
})();

describe("extra courses (ME-1)", () => {
  it("lists the courses of the routine in effect", () => {
    const ids = offeredCourseIds(data, DATE);
    expect(ids.size).toBe(new Set(fixture.classes.map((c) => c.courseCode)).size);
    expect(offeredCourseIds(data, "2026-10-01").size).toBe(0);
  });

  it("gives every section teaching a course with its sessions and lab groups", () => {
    const offers = courseOfferings(data, labCourse, DATE);
    const expected = fixture.classes.filter((c) => c.courseCode === labCourse);
    expect(offers.reduce((n, o) => n + o.sessions.length, 0)).toBe(expected.length);
    for (const o of offers) {
      const groups = new Set(
        expected
          .filter((c) => `${c.batch}-${c.section}` === o.sectionId && c.labGroup)
          .map((c) => `${o.sectionId}/${c.labGroup}`),
      );
      expect(new Set(o.labGroupIds)).toEqual(groups);
      const order = o.sessions.map((s) => `${s.day}${s.start}`);
      expect([...order].sort()).toEqual(order);
    }
    const own = offers[0]!.sectionId;
    expect(courseOfferings(data, labCourse, DATE, own).map((o) => o.sectionId)).not.toContain(own);
  });

  it("puts only the chosen lab group's sessions in the student's routine", () => {
    const offer = courseOfferings(data, labCourse, DATE).find((o) => o.labGroupIds.length > 1)!;
    const lab = offer.labGroupIds[0]!;
    const other = offer.labGroupIds[1]!;
    const student = {
      batchId: null,
      sectionId: "none",
      labGroupId: null,
      extra: [{ course_id: labCourse, section_id: offer.sectionId, lab_group_id: lab }],
    };
    const days = [0, 1, 2, 3, 4, 5].map((d) => routineFor(data, student, `2026-11-${21 + d}`));
    const ids = new Set(days.flatMap((d) => d.entries.map((e) => e.classSlotId)));
    const mine = offer.sessions.filter((s) => s.labGroupId !== other).map((s) => s.slotId);
    expect([...ids].sort()).toEqual([...mine].sort());
  });

  it("checks the saved row", () => {
    const U = "11111111-1111-4111-8111-111111111111";
    const S = "22222222-2222-4222-8222-222222222222";
    const L = "33333333-3333-4333-8333-333333333333";
    const row = {
      id: U,
      user_id: U,
      semester_id: U,
      course_id: U,
      section_id: S,
      lab_group_id: null as string | null,
    };
    const noLab = { sectionId: S, labGroupIds: [], sessions: [] };
    const withLab = { sectionId: S, labGroupIds: [L], sessions: [] };
    expect(extraEnrolmentRow(noLab).safeParse(row).success).toBe(true);
    const missing = extraEnrolmentRow(withLab).safeParse(row);
    expect(missing.success).toBe(false);
    expect(missing.error?.issues[0]?.message).toBe("extra.err.lab");
    expect(extraEnrolmentRow(withLab).safeParse({ ...row, lab_group_id: L }).success).toBe(true);
    expect(extraEnrolmentRow(undefined).safeParse(row).success).toBe(false);
  });
});

describe("profile form", () => {
  it("trims the name and needs 2–80 characters", async () => {
    const { profileForm } = await import("../src/auth/profile-form");
    expect(profileForm.parse({ full_name: "  Mukit  " })).toEqual({ full_name: "Mukit" });
    expect(profileForm.safeParse({ full_name: " a " }).success).toBe(false);
    expect(profileForm.safeParse({ full_name: "x".repeat(81) }).success).toBe(false);
  });
});

describe("formatSize", () => {
  it("shows KB below a megabyte and MB with one decimal above", async () => {
    const { formatSize } = await import("../src/format/size");
    expect(formatSize(900)).toBe("1 KB");
    expect(formatSize(345_600)).toBe("346 KB");
    expect(formatSize(2_400_000)).toBe("2.4 MB");
    expect(formatSize(2_400_000, "bn")).toBe("২.৪ MB");
  });
});
