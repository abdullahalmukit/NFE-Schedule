"use client";
/** Attended / Missed; clicking the chosen one again clears the mark. */
import type { AttendanceStatus } from "@nfe/core";
import { ChoiceChip } from "@nfe/ui/web";
import { useStudent } from "@/lib/offline/student-context";

export function MarkButtons(p: {
  value: AttendanceStatus | null;
  onChange: (status: AttendanceStatus | null) => void;
}) {
  const { tr } = useStudent();
  const pick = (s: AttendanceStatus) => p.onChange(p.value === s ? null : s);
  return (
    <div className="flex gap-2">
      <ChoiceChip
        wide
        label={tr("cs.attended")}
        selected={p.value === "attended"}
        onClick={() => pick("attended")}
      />
      <ChoiceChip
        wide
        label={tr("cs.missed")}
        selected={p.value === "missed"}
        onClick={() => pick("missed")}
      />
    </div>
  );
}
