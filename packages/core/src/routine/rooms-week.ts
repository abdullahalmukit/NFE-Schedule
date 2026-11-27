/**
 * Empty rooms for every working day on one page (RM-1): each working day on
 * its next date from today, in week order, with the rooms free in one slot.
 */
import { dayIndexOfDate } from "./exceptions";
import { addDays } from "./home";
import { versionInEffectFor, type RoutineData } from "./compute";
import { freeRoomIds, roomUsesOn, type RoomUse } from "./rooms";

export interface WeekDay {
  /** Day index, 0 = Saturday. */
  day: number;
  /** Next date of that day from today (today itself included). */
  date: string;
}

/** Working days in week order (from `startDay`), each on its next date from `today`. */
export function upcomingWorkingDays(
  today: string,
  startDay: number,
  workingDays: readonly number[],
): WeekDay[] {
  const todayIndex = dayIndexOfDate(today);
  return [0, 1, 2, 3, 4, 5, 6]
    .map((i) => (startDay + i) % 7)
    .filter((d) => workingDays.includes(d))
    .map((d) => ({ day: d, date: addDays(today, (d - todayIndex + 7) % 7) }));
}

export interface DayRooms extends WeekDay {
  /** A routine version is in effect on that date. */
  hasVersion: boolean;
  /** Room uses that day (for the table view). */
  uses: Map<string, RoomUse[]>;
  /** Free room ids in the slot, in the given room order. */
  free: string[];
}

/** Free rooms in one slot on each of `days`. */
export function weekRoomAvailability(
  data: Pick<
    RoutineData,
    "semesterId" | "versions" | "slots" | "timeSlots" | "exceptions" | "calendar" | "workingDays"
  >,
  days: readonly WeekDay[],
  roomIds: readonly string[],
  slot: { start: string; end: string },
  batchOf: (sectionId: string) => string | null = () => null,
): DayRooms[] {
  return days.map((d) => {
    const hasVersion = Boolean(versionInEffectFor(data.versions, data.semesterId, d.date));
    const uses = hasVersion ? roomUsesOn(data, d.date, batchOf) : new Map<string, RoomUse[]>();
    return {
      ...d,
      hasVersion,
      uses,
      free: hasVersion ? freeRoomIds(uses, roomIds, slot.start, slot.end) : [],
    };
  });
}
