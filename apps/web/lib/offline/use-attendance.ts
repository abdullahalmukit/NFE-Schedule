"use client";
/**
 * Attendance data for N-11 (ME-2): the student's past classes of this
 * semester with their marks, from the local data only (same as the phone).
 */
import { useMemo } from "react";
import { courseAttendance, localIsoDate, pastClasses, str, type AttendanceRecord } from "@nfe/core";
import { useStudent } from "./student-context";
import { useRoutineData, useTables } from "./use-local";

export function useAttendance(courseId?: string) {
  const { stage, userId: uid } = useStudent();
  const local = useRoutineData();
  const tables = useTables(["attendance_records"]);
  const userId = stage === "ready" ? uid : null;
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
    return { local, userId, from, today, past, courses: courseAttendance(past) };
  }, [tables, userId, local, today, courseId]);
}
