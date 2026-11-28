/** Student routine helpers (RT-3…RT-8) on the Fall 2026 V5 fixture (263-A Lab A1). */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  routineFor,
  type ClassSlotRow,
  type RoutineData,
  type Student,
  type VersionRowLite,
} from "../src/routine/compute";
import {
  changedSlotIds,
  diffSlots,
  gridCells,
  isStudentSlot,
  liveStates,
  previousVersion,
  searchRoutine,
  studentChanges,
  weekClassesOf,
  weekDates,
  type SearchItem,
} from "../src/routine/student";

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
const timeSlots = fixture.timeSlots.map((s) => ({
  id: `ts${s.position}`,
  position: s.position,
  start_time: `${s.start}:00`,
  end_time: `${s.end}:00`,
}));
const v5: VersionRowLite = {
  id: "v5",
  semester_id: "fall26",
  status: "published",
  effective_from: "2026-11-01",
  published_at: "2026-10-30T10:00:00Z",
};
const data: RoutineData = { semesterId: "fall26", versions: [v5], slots, timeSlots };
const a1: Student = { batchId: "b263", sectionId: "263-A", labGroupId: "263-A/A1" };
const WED = "2026-11-25";

/** Version 6 = V5 with the A1 Wednesday lab moved to Thursday slot 1 and one room changed. */
function withV6() {
  const lab = slots.find(
    (s) => s.section_id === "263-A" && s.day === 4 && s.lab_group_id === "263-A/A1",
  )!;
  const theory = slots.find((s) => s.section_id === "263-A" && s.day === 4 && !s.lab_group_id)!;
  const v6slots = slots.map((s) => ({
    ...s,
    id: `${s.id}-6`,
    version_id: "v6",
    ...(s.id === lab.id ? { day: 5, time_slot_id: "ts1" } : {}),
    ...(s.id === theory.id ? { room_id: "AB-1:999" } : {}),
  }));
  const v6: VersionRowLite = {
    id: "v6",
    semester_id: "fall26",
    status: "published",
    effective_from: "2026-11-22",
    published_at: "2026-11-21T08:00:00Z",
  };
  return { lab, theory, v6, data: { ...data, versions: [v5, v6], slots: [...slots, ...v6slots] } };
}

describe("week and grid (RT-3)", () => {
  it("gives the 7 days of the week from the start day", () => {
    expect(weekDates(WED)).toEqual([
      "2026-11-21",
      "2026-11-22",
      "2026-11-23",
      "2026-11-24",
      "2026-11-25",
      "2026-11-26",
      "2026-11-27",
    ]);
    expect(weekDates(WED, 1)[0]).toBe("2026-11-22");
    expect(weekDates("2026-11-21", 1)[0]).toBe("2026-11-15");
  });

  it("places classes in their slot column with their span", () => {
    const cells = gridCells(routineFor(data, a1, WED).entries, timeSlots);
    expect(cells.map((c) => [c.entry.start, c.col, c.span])).toEqual([
      ["08:20", 0, 1],
      ["14:40", 4, 1],
    ]);
    const lab2 = { ...cells[0]!.entry, start: "08:20", end: "11:20" };
    expect(gridCells([lab2], timeSlots)[0]).toMatchObject({ col: 0, span: 2 });
    const custom = { ...cells[0]!.entry, start: "10:00", end: "11:00" };
    expect(gridCells([custom], timeSlots)[0]).toMatchObject({ col: 1, span: 1 });
  });
});

describe("what changed (RT-7, RT-8)", () => {
  it("finds the previous version", () => {
    const { v6 } = withV6();
    expect(previousVersion([v5, v6], v6)?.id).toBe("v5");
    expect(previousVersion([v5, v6], v5)).toBeNull();
  });

  it("diffs versions: unchanged rows give nothing, moves and room changes are listed", () => {
    expect(
      diffSlots(
        slots,
        slots.map((s) => ({ ...s, id: `${s.id}x` })),
      ),
    ).toEqual([]);
    const { lab, theory } = withV6();
    const after = slots.map((s) =>
      s.id === lab.id
        ? { ...s, day: 5, time_slot_id: "ts1" }
        : s.id === theory.id
          ? { ...s, room_id: "X" }
          : s,
    );
    const ch = diffSlots(slots, after);
    expect(ch.map((c) => [c.kind, c.fields])).toEqual(
      expect.arrayContaining([
        ["moved", ["day"]],
        ["changed", ["room"]],
      ]),
    );
    expect(ch).toHaveLength(2);
  });

  it("lists only the student's changes, by day", () => {
    const w = withV6();
    const mine = studentChanges(w.data, a1, "v5", "v6");
    expect(mine.map((d) => [d.day, d.changes.map((c) => c.kind)])).toEqual([
      [4, ["changed"]],
      [5, ["moved"]],
    ]);
    const a2 = studentChanges(w.data, { ...a1, labGroupId: "263-A/A2" }, "v5", "v6");
    expect(a2.map((d) => d.day)).toEqual([4]);
    expect(studentChanges(w.data, { ...a1, sectionId: "263-B" }, "v5", "v6")).toEqual([]);
  });

  it("badges changed classes for the badge days only", () => {
    const w = withV6();
    const now = Date.parse("2026-11-23T08:00:00Z");
    const ids = changedSlotIds(w.data, "2026-11-23", now, 7);
    expect(ids).toEqual(new Set([`${w.lab.id}-6`, `${w.theory.id}-6`]));
    expect(changedSlotIds(w.data, "2026-11-23", now + 10 * 86_400_000, 7).size).toBe(0);
    expect(changedSlotIds(data, "2026-11-23", now, 7).size).toBe(0);
  });

  it("knows a student's own slots", () => {
    const theory = slots.find((s) => s.section_id === "263-A" && !s.lab_group_id)!;
    const otherLab = slots.find((s) => s.lab_group_id === "263-A/A2")!;
    expect(isStudentSlot(theory, a1)).toBe(true);
    expect(isStudentSlot(otherLab, a1)).toBe(false);
  });
});

describe("search (RT-5)", () => {
  const items: SearchItem[] = [
    { kind: "teacher", id: "f1", label: "DAMR", detail: "Dr. Abdul Malek Rahman" },
    { kind: "teacher", id: "f2", label: "DNU", detail: "Dilruba Nur" },
    { kind: "course", id: "c1", label: "0531-1103", detail: "Food Chemistry" },
    { kind: "room", id: "r1", label: "AB-1: 304", detail: "Classroom" },
    { kind: "section", id: "s1", label: "263-A", detail: "" },
  ];
  it("matches initials, codes, rooms without punctuation and names", () => {
    expect(searchRoutine("damr", items)[0]).toMatchObject({
      kind: "teacher",
      items: [{ id: "f1" }],
    });
    expect(searchRoutine("ab1 304", items)[0]!.items[0]!.id).toBe("r1");
    expect(searchRoutine("0531", items)[0]!.items[0]!.id).toBe("c1");
    expect(searchRoutine("food chem", items)[0]!.items[0]!.id).toBe("c1");
    expect(searchRoutine("263a", items)[0]).toMatchObject({ kind: "section" });
    expect(searchRoutine("  ", items)).toEqual([]);
  });
  it("orders groups Teachers, Courses, Rooms, Sections", () => {
    expect(searchRoutine("d", items).map((g) => g.kind)).toEqual(["teacher", "course"]);
  });
});

describe("week classes of a teacher (mockup 4)", () => {
  it("lists DAMR's classes by day and time", () => {
    const week = weekClassesOf(data, "teacher", "DAMR", WED);
    const expected = fixture.classes.filter((c) => c.facultyInitial === "DAMR").length;
    expect(week.reduce((n, d) => n + d.items.length, 0)).toBe(expected);
    for (const d of week) {
      const starts = d.items.map((i) => i.start);
      expect(starts).toEqual([...starts].sort());
    }
    expect(weekClassesOf({ ...data, versions: [] }, "teacher", "DAMR", WED)).toEqual([]);
  });
});

describe("live state (RT-6)", () => {
  it("marks the running class and counts down to the next", () => {
    const entries = routineFor(data, a1, WED).entries;
    const at9 = liveStates(entries, "09:00");
    expect(at9.get(entries[0]!.key)).toEqual({
      kind: "now",
      minutesLeft: 50,
      minutesPassed: 40,
      total: 90,
    });
    expect(at9.get(entries[1]!.key)).toEqual({ kind: "next", minutesTo: 340 });
    expect(liveStates(entries, "07:20").get(entries[0]!.key)).toEqual({
      kind: "next",
      minutesTo: 60,
    });
    expect(liveStates(entries, "20:00").size).toBe(0);
  });

  it("marks finished classes ended while the day still has classes", () => {
    const entries = routineFor(data, a1, WED).entries;
    const between = liveStates(entries, "10:00");
    expect(between.get(entries[0]!.key)).toEqual({ kind: "ended" });
    expect(between.get(entries[1]!.key)?.kind).toBe("next");
    const last = entries[entries.length - 1]!;
    expect(liveStates(entries, last.end).size).toBe(0);
  });
});
