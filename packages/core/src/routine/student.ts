/**
 * Student routine screens (RT-2…RT-8, RT-11): the week shown in the date
 * strip, placing classes on the weekly grid, what changed for one student
 * between two versions, the "Changed" badge, search, the weekly classes of a
 * teacher / course / room / section, and the live "now / next" state.
 * Pure functions over local rows, shared by the phone and the PWA.
 */
import {
  versionInEffectFor,
  type ClassSlotRow,
  type RoutineData,
  type RoutineEntry,
  type Student,
  type TimeSlotRow,
  type VersionRowLite,
} from "./compute";
import { dayIndexOfDate } from "./exceptions";
import { addDays } from "./home";
import { toMinutes } from "../format/time";

const live = <T extends { deleted_at?: string | null }>(rows: readonly T[] | undefined) =>
  (rows ?? []).filter((r) => !r.deleted_at);

/** The 7 dates of the week holding `date`, starting on `startDay` (0 = Saturday). */
export function weekDates(date: string, startDay = 0): string[] {
  const back = (dayIndexOfDate(date) - startDay + 7) % 7;
  const first = addDays(date, -back);
  return Array.from({ length: 7 }, (_, i) => addDays(first, i));
}

export interface GridCell {
  entry: RoutineEntry;
  /** 0-based column (time slot position − 1). */
  col: number;
  span: number;
}

/**
 * Weekly grid (RT-3): each class goes in the column of the slot it starts in
 * and spans the slots it covers. A makeup class at a custom time goes in the
 * slot its start falls in.
 */
export function gridCells(
  entries: readonly RoutineEntry[],
  timeSlots: readonly TimeSlotRow[],
): GridCell[] {
  const slots = live(timeSlots).sort((a, b) => a.position - b.position);
  if (!slots.length) return [];
  const colOf = (time: string) => {
    const m = toMinutes(time);
    let col = 0;
    slots.forEach((s, i) => {
      if (toMinutes(s.start_time) <= m) col = i;
    });
    return col;
  };
  return entries.map((entry) => {
    const col = colOf(entry.start);
    const endMin = toMinutes(entry.end);
    let last = col;
    slots.forEach((s, i) => {
      if (i > col && toMinutes(s.start_time) < endMin) last = i;
    });
    return { entry, col, span: last - col + 1 };
  });
}

/** The version that was in effect before `current` in the same semester (for "What changed"). */
export function previousVersion<V extends VersionRowLite>(
  versions: readonly V[],
  current: V,
): V | null {
  const order = (v: VersionRowLite) => `${v.effective_from ?? ""}|${v.published_at ?? ""}`;
  return (
    live(versions)
      .filter(
        (v) =>
          v.id !== current.id &&
          v.semester_id === current.semester_id &&
          v.status !== "draft" &&
          v.published_at &&
          order(v) < order(current),
      )
      .sort((a, b) => order(b).localeCompare(order(a)))[0] ?? null
  );
}

/** A class of the student's own section and lab group, or of an extra enrolment. */
export function isStudentSlot(s: ClassSlotRow, student: Student): boolean {
  if (s.section_id === student.sectionId) {
    return !s.lab_group_id || s.lab_group_id === student.labGroupId;
  }
  return (student.extra ?? []).some(
    (x) =>
      x.section_id === s.section_id &&
      x.course_id === s.course_id &&
      (!s.lab_group_id || !x.lab_group_id || x.lab_group_id === s.lab_group_id),
  );
}

export type SlotChangeKind = "added" | "removed" | "moved" | "changed";
export type SlotChangeField = "day" | "time" | "faculty" | "room";

export interface SlotChange {
  kind: SlotChangeKind;
  before?: ClassSlotRow;
  after?: ClassSlotRow;
  fields: SlotChangeField[];
}

/**
 * Version diff on synced rows. Same rule as `diffRoutines` in `@nfe/parser`
 * (which works on the import's text): a class is section + course + section
 * label + lab group; same day and slot → unchanged or "changed" (teacher /
 * room); the rest are paired as "moved"; leftovers are added / removed.
 */
export function diffSlots(
  before: readonly ClassSlotRow[],
  after: readonly ClassSlotRow[],
): SlotChange[] {
  const idOf = (c: ClassSlotRow) =>
    `${c.section_id}|${c.course_id}|${c.section_label}|${c.lab_group_id ?? ""}`;
  const whereOf = (c: ClassSlotRow) => `${c.day}|${c.time_slot_id}`;
  const group = (xs: readonly ClassSlotRow[]) => {
    const m = new Map<string, ClassSlotRow[]>();
    for (const x of live(xs)) m.set(idOf(x), [...(m.get(idOf(x)) ?? []), x]);
    return m;
  };
  const details = (o: ClassSlotRow, n: ClassSlotRow): SlotChangeField[] => [
    ...(o.faculty_id !== n.faculty_id ? (["faculty"] as const) : []),
    ...(o.room_id !== n.room_id ? (["room"] as const) : []),
  ];
  const A = group(before);
  const B = group(after);
  const changes: SlotChange[] = [];
  for (const id of new Set([...A.keys(), ...B.keys()])) {
    const olds = [...(A.get(id) ?? [])];
    const news = [...(B.get(id) ?? [])];
    for (let i = olds.length - 1; i >= 0; i -= 1) {
      const j = news.findIndex((n) => whereOf(n) === whereOf(olds[i]!));
      if (j < 0) continue;
      const o = olds.splice(i, 1)[0]!;
      const n = news.splice(j, 1)[0]!;
      const fields = details(o, n);
      if (fields.length || o.span !== n.span) {
        changes.push({
          kind: "changed",
          before: o,
          after: n,
          fields: fields.length ? fields : ["time"],
        });
      }
    }
    while (olds.length && news.length) {
      const o = olds.shift()!;
      const n = news.shift()!;
      changes.push({
        kind: "moved",
        before: o,
        after: n,
        fields: [
          ...(o.day !== n.day ? (["day"] as const) : []),
          ...(o.time_slot_id !== n.time_slot_id ? (["time"] as const) : []),
          ...details(o, n),
        ],
      });
    }
    for (const o of olds) changes.push({ kind: "removed", before: o, fields: [] });
    for (const n of news) changes.push({ kind: "added", after: n, fields: [] });
  }
  return changes;
}

/**
 * What changed for one student between two versions (N-16), grouped by day
 * (a move is listed on the day it moved to), days in week order, classes by slot.
 */
export function studentChanges(
  data: Pick<RoutineData, "slots" | "timeSlots">,
  student: Student,
  previousId: string,
  currentId: string,
): { day: number; changes: SlotChange[] }[] {
  const mine = (id: string) =>
    live(data.slots).filter((s) => s.version_id === id && isStudentSlot(s, student));
  const position = new Map(live(data.timeSlots).map((t) => [t.id, t.position]));
  const changes = diffSlots(mine(previousId), mine(currentId));
  const byDay = new Map<number, SlotChange[]>();
  for (const c of changes) {
    const at = (c.after ?? c.before)!;
    byDay.set(at.day, [...(byDay.get(at.day) ?? []), c]);
  }
  const posOf = (c: SlotChange) => position.get((c.after ?? c.before)!.time_slot_id) ?? 0;
  return [...byDay.entries()]
    .sort(([a], [b]) => a - b)
    .map(([day, list]) => ({ day, changes: list.sort((a, b) => posOf(a) - posOf(b)) }));
}

/**
 * Class slots that are new or moved / changed in the version in effect today,
 * while it is newer than `changed_badge_days` (RT-7 "Changed" badge).
 */
export function changedSlotIds(
  data: Pick<RoutineData, "semesterId" | "versions" | "slots">,
  today: string,
  nowMs: number,
  badgeDays: number,
): Set<string> {
  const current = versionInEffectFor(data.versions, data.semesterId, today);
  if (!current?.published_at || badgeDays <= 0) return new Set();
  const age = nowMs - Date.parse(current.published_at);
  if (age < 0 || age > badgeDays * 86_400_000) return new Set();
  const prev = previousVersion(data.versions, current);
  if (!prev) return new Set();
  const of = (id: string) => live(data.slots).filter((s) => s.version_id === id);
  const changes = diffSlots(of(prev.id), of(current.id));
  return new Set(changes.flatMap((c) => (c.after && c.kind !== "removed" ? [c.after.id] : [])));
}

// ---------------------------------------------------------------- search (RT-5)

export type SearchKind = "teacher" | "course" | "room" | "section";

export interface SearchItem {
  kind: SearchKind;
  id: string;
  /** "DAMR", "0531-1103", "AB-1: 304", "263-A" */
  label: string;
  /** Full name, course title … */
  detail: string;
}

const norm = (s: string) => s.toLowerCase().replace(/[\s\-:.,()]/g, "");

/** Results grouped Teachers, Courses, Rooms, Sections; best matches first, at most `limit` each. */
export function searchRoutine(
  query: string,
  items: readonly SearchItem[],
  limit = 8,
): { kind: SearchKind; items: SearchItem[] }[] {
  const q = norm(query);
  if (!q) return [];
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const score = (it: SearchItem) => {
    const label = norm(it.label);
    const detail = it.detail.toLowerCase();
    if (label === q) return 0;
    if (label.startsWith(q)) return 1;
    if (label.includes(q)) return 2;
    if (words.every((w) => detail.includes(w))) return 3;
    if (norm(it.detail).includes(q)) return 4;
    return -1;
  };
  const kinds: SearchKind[] = ["teacher", "course", "room", "section"];
  return kinds
    .map((kind) => ({
      kind,
      items: items
        .filter((it) => it.kind === kind)
        .map((it) => ({ it, s: score(it) }))
        .filter((x) => x.s >= 0)
        .sort(
          (a, b) => a.s - b.s || a.it.label.localeCompare(b.it.label, undefined, { numeric: true }),
        )
        .slice(0, limit)
        .map((x) => x.it),
    }))
    .filter((g) => g.items.length);
}

// ---------------------------------------------------------------- weekly classes of one thing

export interface WeekItem {
  slot: ClassSlotRow;
  start: string;
  end: string;
}

/**
 * The weekly classes of a teacher, course, room or section in the version in
 * effect on `date` (the "This week" list of mockup 4), by day then time.
 */
export function weekClassesOf(
  data: Pick<RoutineData, "semesterId" | "versions" | "slots" | "timeSlots" | "workingDays">,
  kind: SearchKind,
  id: string,
  date: string,
): { day: number; items: WeekItem[] }[] {
  const version = versionInEffectFor(data.versions, data.semesterId, date);
  if (!version) return [];
  const slotsById = new Map(live(data.timeSlots).map((s) => [s.id, s]));
  const slotsByPos = new Map(live(data.timeSlots).map((s) => [s.position, s]));
  const field = {
    teacher: "faculty_id",
    course: "course_id",
    room: "room_id",
    section: "section_id",
  } as const;
  const days = new Map<number, WeekItem[]>();
  for (const s of live(data.slots)) {
    if (s.version_id !== version.id || s[field[kind]] !== id) continue;
    const first = slotsById.get(s.time_slot_id);
    if (!first) continue;
    const last = slotsByPos.get(first.position + Math.max(1, s.span) - 1) ?? first;
    days.set(s.day, [
      ...(days.get(s.day) ?? []),
      { slot: s, start: first.start_time.slice(0, 5), end: last.end_time.slice(0, 5) },
    ]);
  }
  const working = data.workingDays ?? [0, 1, 2, 3, 4, 5];
  return [...days.entries()]
    .filter(([d]) => working.includes(d))
    .sort(([a], [b]) => a - b)
    .map(([day, items]) => ({
      day,
      items: items.sort((a, b) => a.start.localeCompare(b.start)),
    }));
}

// ---------------------------------------------------------------- live state (RT-6)

export type LiveState =
  | { kind: "now"; minutesLeft: number; minutesPassed: number; total: number }
  | { kind: "next"; minutesTo: number }
  | { kind: "ended" };

/**
 * On today's list: the running class shows how far it has gone; the first
 * class still to come shows a countdown; classes already over are "ended"
 * while the day still has classes to go, and once the last class is over no
 * class carries a state. Cancelled classes get no state.
 */
export function liveStates(entries: readonly RoutineEntry[], now: string): Map<string, LiveState> {
  const m = toMinutes(now);
  const out = new Map<string, LiveState>();
  const held = entries.filter((e) => e.status !== "cancelled");
  if (!held.some((e) => toMinutes(e.end) > m)) return out;
  let nextSet = false;
  for (const e of held) {
    const start = toMinutes(e.start);
    const end = toMinutes(e.end);
    if (end <= m) out.set(e.key, { kind: "ended" });
    else if (start <= m)
      out.set(e.key, {
        kind: "now",
        minutesLeft: end - m,
        minutesPassed: m - start,
        total: end - start,
      });
    else if (!nextSet) {
      out.set(e.key, { kind: "next", minutesTo: start - m });
      nextSet = true;
    }
  }
  return out;
}

// ---------------------------------------------------------------- class changes (N-6, CR-5)

/**
 * Every class of a section on a date in the version in effect, all lab
 * groups included (a CR or teacher picks the class to change).
 */
export function sectionClassesOn(
  data: Pick<RoutineData, "semesterId" | "versions" | "slots" | "timeSlots" | "workingDays">,
  sectionId: string,
  date: string,
): WeekItem[] {
  const day = dayIndexOfDate(date);
  return weekClassesOf(data, "section", sectionId, date).find((d) => d.day === day)?.items ?? [];
}

/**
 * Rooms with no class in the time slot on that date: the version in effect
 * (a class spanning slots blocks each of them) plus room changes and makeup
 * classes already posted for the date. Used to suggest rooms (N-6).
 */
export function freeRoomsAt(
  data: Pick<RoutineData, "semesterId" | "versions" | "slots" | "timeSlots" | "exceptions">,
  date: string,
  timeSlotId: string,
  roomIds: readonly string[],
): string[] {
  const slots = live(data.timeSlots);
  const pos = new Map(slots.map((s) => [s.id, s.position]));
  const want = pos.get(timeSlotId);
  if (want === undefined) return [...roomIds];
  const version = versionInEffectFor(data.versions, data.semesterId, date);
  const day = dayIndexOfDate(date);
  const busy = new Set<string>();
  for (const s of live(data.slots)) {
    if (s.version_id !== version?.id || s.day !== day || !s.room_id) continue;
    const p = pos.get(s.time_slot_id);
    if (p !== undefined && want >= p && want < p + Math.max(1, s.span)) busy.add(s.room_id);
  }
  for (const e of live(data.exceptions)) {
    if (!e.new_room_id) continue;
    const at = e.new_date ?? e.date;
    const slotId =
      e.new_time_slot_id ?? data.slots.find((s) => s.id === e.class_slot_id)?.time_slot_id;
    if (at === date && slotId === timeSlotId && e.type !== "cancelled") busy.add(e.new_room_id);
  }
  return roomIds.filter((id) => !busy.has(id));
}
