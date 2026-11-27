/**
 * Empty rooms (RM-1) and the room timeline (RM-2) for one date: which room
 * is used when, from the version in effect plus the class changes posted
 * for that date (a cancelled or moved class frees its room; a room change,
 * a class moved here or a makeup class takes one). Holidays and no-class
 * days free the rooms of the batches they apply to.
 */
import { calendarDayFor, versionInEffectFor, type ClassSlotRow, type RoutineData } from "./compute";
import { dayIndexOfDate } from "./exceptions";
import { toMinutes } from "../format/time";

export type RoomUseStatus = "normal" | "room_changed" | "moved_here" | "makeup";

export interface RoomUse {
  /** Class slot id, or the exception id for a moved or makeup class. */
  key: string;
  roomId: string;
  courseId: string;
  sectionId: string;
  labGroupId: string | null;
  facultyId: string | null;
  /** "08:20" (24 h). */
  start: string;
  end: string;
  status: RoomUseStatus;
}

const live = <T extends { deleted_at?: string | null }>(rows: readonly T[] | undefined) =>
  (rows ?? []).filter((r) => !r.deleted_at);
const hhmm = (t: string) => t.slice(0, 5);

/**
 * Every room use on a date, per room id, earliest first. `batchOf` gives a
 * section's batch, so a holiday for some batches frees only their rooms.
 */
export function roomUsesOn(
  data: Pick<
    RoutineData,
    "semesterId" | "versions" | "slots" | "timeSlots" | "exceptions" | "calendar" | "workingDays"
  >,
  date: string,
  batchOf: (sectionId: string) => string | null = () => null,
): Map<string, RoomUse[]> {
  const out = new Map<string, RoomUse[]>();
  const day = dayIndexOfDate(date);
  if (!(data.workingDays ?? [0, 1, 2, 3, 4, 5]).includes(day)) return out;

  const offCache = new Map<string, boolean>();
  const off = (sectionId: string) => {
    let v = offCache.get(sectionId);
    if (v === undefined) {
      const cal = calendarDayFor(data.calendar, date, batchOf(sectionId));
      v = Boolean(cal && cal.type !== "special");
      offCache.set(sectionId, v);
    }
    return v;
  };

  const slotsById = new Map(live(data.timeSlots).map((s) => [s.id, s]));
  const slotsByPos = new Map(live(data.timeSlots).map((s) => [s.position, s]));
  const timeOf = (timeSlotId: string | null, span = 1) => {
    const first = timeSlotId ? slotsById.get(timeSlotId) : undefined;
    if (!first) return null;
    const last = slotsByPos.get(first.position + Math.max(1, span) - 1) ?? first;
    return { start: hhmm(first.start_time), end: hhmm(last.end_time) };
  };

  const add = (u: RoomUse) => {
    if (off(u.sectionId)) return;
    const list = out.get(u.roomId) ?? [];
    list.push(u);
    out.set(u.roomId, list);
  };
  const fromSlot = (
    s: ClassSlotRow,
    key: string,
    roomId: string | null,
    at: { start: string; end: string } | null,
    status: RoomUseStatus,
  ) => {
    if (!roomId || !at) return;
    add({
      key,
      roomId,
      courseId: s.course_id,
      sectionId: s.section_id,
      labGroupId: s.lab_group_id,
      facultyId: s.faculty_id,
      start: at.start,
      end: at.end,
      status,
    });
  };

  const version = versionInEffectFor(data.versions, data.semesterId, date);
  const exceptions = live(data.exceptions);
  const slotById = new Map(live(data.slots).map((s) => [s.id, s]));

  for (const s of live(data.slots)) {
    if (s.version_id !== version?.id || s.day !== day) continue;
    const ex = exceptions.find((e) => e.class_slot_id === s.id && e.date === date);
    const at = timeOf(s.time_slot_id, s.span);
    if (ex?.type === "cancelled") continue;
    if (ex?.type === "rescheduled") {
      if (!ex.new_date || ex.new_date === date) {
        fromSlot(
          s,
          ex.id,
          ex.new_room_id ?? s.room_id,
          timeOf(ex.new_time_slot_id, s.span) ?? at,
          "moved_here",
        );
      }
      continue;
    }
    if (ex?.type === "room_change")
      fromSlot(s, s.id, ex.new_room_id ?? s.room_id, at, "room_changed");
    else fromSlot(s, s.id, s.room_id, at, "normal");
  }

  for (const ex of exceptions) {
    if (ex.type === "rescheduled" && ex.new_date === date && ex.date !== date && ex.class_slot_id) {
      const s = slotById.get(ex.class_slot_id);
      if (s)
        fromSlot(
          s,
          ex.id,
          ex.new_room_id ?? s.room_id,
          timeOf(ex.new_time_slot_id, s.span),
          "moved_here",
        );
    }
    if (ex.type === "makeup" && ex.date === date && ex.course_id && ex.new_room_id) {
      const at = ex.new_time_slot_id
        ? timeOf(ex.new_time_slot_id)
        : ex.new_start && ex.new_end
          ? { start: hhmm(ex.new_start), end: hhmm(ex.new_end) }
          : null;
      if (at)
        add({
          key: ex.id,
          roomId: ex.new_room_id,
          courseId: ex.course_id,
          sectionId: ex.section_id,
          labGroupId: ex.lab_group_id,
          facultyId: ex.faculty_id,
          start: at.start,
          end: at.end,
          status: "makeup",
        });
    }
  }

  for (const list of out.values()) {
    list.sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
  }
  return out;
}

const overlaps = (u: { start: string; end: string }, start: string, end: string) =>
  toMinutes(u.start) < toMinutes(end) && toMinutes(start) < toMinutes(u.end);

/** Rooms (in the given order) not used at any moment between `start` and `end`. */
export function freeRoomIds(
  uses: ReadonlyMap<string, readonly RoomUse[]>,
  roomIds: readonly string[],
  start: string,
  end: string,
): string[] {
  return roomIds.filter((id) => !(uses.get(id) ?? []).some((u) => overlaps(u, start, end)));
}

export type RoomTimelineItem =
  | { kind: "busy"; use: RoomUse }
  /** One or more free time slots in a row. */
  | { kind: "free"; start: string; end: string; minutes: number };

/**
 * A room's day (N-9): its classes and the free stretches between the day's
 * time slots, in time order. Uses outside the time slots (a makeup at a
 * custom time) are placed by their start time.
 */
export function roomTimeline(
  uses: readonly RoomUse[],
  timeSlots: RoutineData["timeSlots"],
): RoomTimelineItem[] {
  const slots = live(timeSlots)
    .map((s) => ({ start: hhmm(s.start_time), end: hhmm(s.end_time), position: s.position }))
    .sort((a, b) => a.position - b.position);
  const items: RoomTimelineItem[] = uses.map((use) => ({ kind: "busy", use }));
  const runs: { start: string; end: string }[] = [];
  let joined = false;
  for (const s of slots) {
    if (uses.some((u) => overlaps(u, s.start, s.end))) {
      joined = false;
      continue;
    }
    // Free slots in a row join across a break (lunch) unless something uses the break.
    const last = runs[runs.length - 1];
    if (joined && last && !uses.some((u) => overlaps(u, last.end, s.start))) last.end = s.end;
    else runs.push({ start: s.start, end: s.end });
    joined = true;
  }
  for (const r of runs) {
    items.push({ kind: "free", ...r, minutes: toMinutes(r.end) - toMinutes(r.start) });
  }
  const at = (i: RoomTimelineItem) => (i.kind === "busy" ? i.use.start : i.start);
  return items.sort((a, b) => at(a).localeCompare(at(b)));
}

/** Loose room match for search: "ab1 304", "AB-1:304" and "304" all find "AB-1: 304". */
export function roomMatches(label: string, query: string): boolean {
  const norm = (s: string) => s.toLowerCase().replace(/[\s\-:]/g, "");
  return norm(label).includes(norm(query));
}

/**
 * The time slot to show first: the one running now, else the next one that
 * day, else the first (outside class hours or another day).
 */
export function defaultSlotId(
  timeSlots: RoutineData["timeSlots"],
  now: string | null,
): string | null {
  const slots = live(timeSlots).sort((a, b) => a.position - b.position);
  if (!slots.length) return null;
  if (now) {
    const m = toMinutes(now);
    const hit = slots.find((s) => toMinutes(hhmm(s.end_time)) > m);
    if (hit) return hit.id;
  }
  return slots[0]!.id;
}
