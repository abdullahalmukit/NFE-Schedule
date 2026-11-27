"use client";
/** SYNC-4 on the web: "Updated 5 min ago" / "Offline · showing data from 09:12". */
import { fill, formatTime, localDigits } from "@nfe/core";
import { useStudent } from "@/lib/offline/student-context";

export function FreshnessLabel() {
  const { freshness, locale, tr } = useStudent();
  if (freshness.kind === "never") {
    return <p className="font-body text-caption text-text-muted">{tr("sync.never")}</p>;
  }
  if (freshness.kind === "offline") {
    const at = new Date(freshness.since);
    const time = `${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}`;
    return (
      <p className="font-body text-caption text-warning">
        {fill(tr("sync.offline"), { time: formatTime(time, "file", locale) })}
      </p>
    );
  }
  return (
    <p className="font-body text-caption text-text-muted">
      {freshness.minutes < 1
        ? tr("sync.justNow")
        : fill(tr("sync.updated"), { n: localDigits(freshness.minutes, locale) })}
    </p>
  );
}
