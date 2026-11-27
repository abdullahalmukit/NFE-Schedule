/** Saves or clears an attendance mark offline (ME-2); the next sync uploads it. */
import { attendanceFor, attendanceRow, type AttendanceStatus, type RoutineEntry } from "@nfe/core";
import { queueWrite } from "../sync/outbox";
import { runSync } from "../sync/runner";

export async function setMark(
  userId: string,
  entry: RoutineEntry,
  date: string,
  status: AttendanceStatus | null,
): Promise<void> {
  const row = attendanceFor(userId, entry, date, status ?? "attended");
  if (status === null) await queueWrite("attendance_records", "delete", { id: row.id });
  else await queueWrite("attendance_records", "upsert", attendanceRow.parse(row));
  void runSync("refresh");
}
