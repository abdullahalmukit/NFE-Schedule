"use client";

import { useState } from "react";
import {
  exportUntil,
  featureOn,
  fill,
  GOOGLE_CALENDAR_IMPORT_URL,
  localDigits,
  localIsoDate,
  routineIcs,
  shortDate,
  str,
  type MessageKey,
} from "@nfe/core";
import { Button, Card } from "@nfe/ui/web";
import { useStudent } from "@/lib/offline/student-context";
import { useRoutineData } from "@/lib/offline/use-local";

/**
 * N-14 on the web: calendar export (ME-4) as an .ics download from the offline
 * data, plus Google Calendar's import page. Class reminders (NT-4) are phone-only.
 */
export function CalendarExportCard() {
  const { tr, locale } = useStudent();
  const local = useRoutineData();
  const [message, setMessage] = useState<string | null>(null);
  if (!featureOn(local.flags, "calendar_export")) return null;

  const own = local.viewer;
  const n = local.names;
  const today = localIsoDate(new Date());
  const until = exportUntil(today, str(local.semester?.ends_on) || null);

  const download = () => {
    if (!local.data || !own) return setMessage(tr("ics.noClass"));
    const classLabel = own.teacher
      ? n.teacherInitial(own.teacher.facultyId)
      : [n.section(own.sectionId), own.labGroupId ? n.labGroup(own.labGroupId) : null]
          .filter(Boolean)
          .join(" · ");
    const { ics, count } = routineIcs({
      data: local.data,
      student: own,
      names: n,
      fromDate: today,
      untilDate: until,
      calendarName: fill(tr("ics.calName"), { class: classLabel }),
      locale,
      now: new Date(),
    });
    if (!count) return setMessage(tr("ics.none"));
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "nfe-schedule-routine.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage(fill(tr("ics.done"), { n: localDigits(count, locale) }));
  };

  const caption = (key: MessageKey) => (
    <h2 className="font-body text-caption font-semibold tracking-wide text-text-muted">
      {tr(key).toUpperCase()}
    </h2>
  );

  return (
    <>
      <section className="flex flex-col gap-2">
        {caption("st.reminders")}
        <p className="font-body text-small text-text-muted">{tr("rem.phoneOnly")}</p>
      </section>
      <section className="flex flex-col gap-2">
        {caption("st.calendar")}
        <Card>
          <div className="flex flex-col gap-3">
            <p className="font-body text-small text-text-muted">
              {own
                ? fill(tr("ics.exportHelp"), { date: shortDate(until, locale) })
                : tr("ics.noClass")}
            </p>
            <Button label={tr("ics.download")} icon="download" disabled={!own} onClick={download} />
            <a
              href={GOOGLE_CALENDAR_IMPORT_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-12 w-full items-center justify-center rounded-button border border-border px-5 font-body text-small font-semibold text-text hover:bg-surface-raised"
            >
              {tr("ics.google")}
            </a>
            <p className="font-body text-caption text-text-muted">{tr("ics.googleHelp")}</p>
            {message ? (
              <p role="status" className="font-body text-small font-semibold text-accent">
                {message}
              </p>
            ) : null}
          </div>
        </Card>
      </section>
    </>
  );
}
