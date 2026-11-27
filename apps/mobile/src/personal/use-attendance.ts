/**
 * Attendance data for N-11 and the class sheet (ME-2): the student's past
 * classes of this semester with their marks, from local data only.
 */
import { useMemo } from "react";
import {
  courseAttendance,
  localIsoDate,
  pastClasses,
  type AttendanceRecord,
  type CourseAttendance,
  type PastClass,
} from "@nfe/core";
import { useAuth } from "../auth/auth-provider";
import { str, useRoutineData, type RoutineLocal } from "../routine/use-routine-data";
import { useTables } from "../sync/use-tables";

export interface AttendanceLocal {
  local: RoutineLocal;
  userId: string | null;
  records: AttendanceRecord[];
  /** First day counted: the semester start, else the first routine in effect. */
  from: string;
  today: string;
  past: PastClass[];
  courses: CourseAttendance[];
}

export function useAttendance(courseId?: string): AttendanceLocal {
  const auth = useAuth();
  const local = useRoutineData();
  const tables = useTables(["attendance_records"]);
  const userId = auth.stage === "ready" ? (auth.session?.user.id ?? null) : null;
  const today = localIsoDate(new Date());

  return useMemo(() => {
    const records = (tables?.attendance_records ?? []).filter(
      (r) => r.user_id === userId,
    ) as unknown as AttendanceRecord[];
    const firstVersion = local.versions
      .filter((v) => v.semester_id === local.data?.semesterId && v.effective_from)
      .map((v) => v.effective_from!)
      .sort()[0];
    const from = str(local.semester?.starts_on) || firstVersion || today;
    const past =
      local.data && local.own && userId
        ? pastClasses(local.data, local.own, records, from, today, courseId)
        : [];
    return {
      local,
      userId,
      records,
      from,
      today,
      past,
      courses: courseAttendance(past),
    };
  }, [tables, userId, local, today, courseId]);
}
