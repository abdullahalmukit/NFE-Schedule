"use client";
import { useMemo, useState } from "react";
import {
  fill,
  formatTime,
  localDigits,
  localIsoDate,
  localTime,
  QUICK_LATE_MINUTES,
  quickAlertClasses,
  quickCancelRow,
  quickLateNotice,
  t,
  type Locale,
  type MessageKey,
  type RoutineEntry,
  type RoutineLocal,
} from "@nfe/core";
import { Button, Card } from "@nfe/ui/web";
import { runSync } from "@/lib/offline/runner";
import { useNow } from "@/lib/offline/use-now";
import { createClient } from "@/lib/supabase/client";

/**
 * N-6 faculty quick alert (FAC-3): each class still to come today with
 * "Cancelled" and "Running 15 min late". One click, then a confirmation; the
 * server checks the teacher teaches that section (RLS) and notifies students.
 */
export function QuickAlertCard(p: {
  local: RoutineLocal;
  locale: Locale;
  userId: string;
  online: boolean;
}) {
  const now = useNow();
  const tr = (key: MessageKey) => t(p.locale, key);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const today = localIsoDate(now);
  const nowTime = localTime(now);
  const teacher = p.local.teaching;
  const data = p.local.data;
  const classes = useMemo(
    () => (data && teacher ? quickAlertClasses(data, teacher, today, nowTime) : []),
    [data, teacher, today, nowTime],
  );
  if (!teacher) return null;

  const n = p.local.names;
  const time = (v: string) => formatTime(v, "file", p.locale);
  const min = localDigits(QUICK_LATE_MINUTES, p.locale);
  const sectionOf = (e: RoutineEntry) =>
    e.labGroupId
      ? `${n.section(e.sectionId)} · ${n.labGroup(e.labGroupId)}`
      : n.section(e.sectionId);

  const send = async (e: RoutineEntry, kind: "cancel" | "late") => {
    const vars = {
      course: n.courseCode(e.courseId),
      time: time(e.start),
      section: sectionOf(e),
      min,
    };
    const ask = fill(tr(kind === "cancel" ? "qa.confirmCancel" : "qa.confirmLate"), vars);
    if (!window.confirm(ask)) return;
    setBusy(true);
    setMessage(null);
    const supabase = createClient();
    const { error } =
      kind === "cancel"
        ? await supabase.from("class_exceptions").insert(quickCancelRow(e, today, p.userId)!)
        : await supabase
            .from("notices")
            .insert(quickLateNotice({ entry: e, date: today, names: n, userId: p.userId }));
    setBusy(false);
    setMessage(
      error
        ? { ok: false, text: tr("qa.failed") }
        : { ok: true, text: fill(tr("qa.sent"), { section: vars.section }) },
    );
    if (!error) void runSync("refresh");
  };

  return (
    <div className="flex flex-col gap-2">
      <h2 className="font-body text-caption font-semibold uppercase text-text-muted">
        {tr("qa.title")}
      </h2>
      <Card>
        <div className="flex flex-col gap-3">
          <p className="font-body text-small text-text-muted">
            {p.online ? tr("qa.help") : tr("qa.offline")}
          </p>
          {classes.length === 0 ? (
            <p className="font-body text-body text-text-muted">{tr("qa.none")}</p>
          ) : null}
          {classes.map((e, i) => (
            <div
              key={e.key}
              className={`flex flex-col gap-2 ${i > 0 ? "border-t border-border pt-3" : ""}`}
            >
              <p className="font-body text-body font-semibold">
                {`${time(e.start)} · ${n.courseCode(e.courseId)} · ${sectionOf(e)}`}
              </p>
              <div className="flex gap-2">
                {quickCancelRow(e, today, p.userId) ? (
                  <Button
                    label={tr("qa.cancel")}
                    variant="secondary"
                    size="medium"
                    className="flex-1"
                    disabled={!p.online || busy}
                    onClick={() => void send(e, "cancel")}
                  />
                ) : null}
                <Button
                  label={fill(tr("qa.late"), { min })}
                  variant="secondary"
                  size="medium"
                  className="flex-1"
                  disabled={!p.online || busy}
                  onClick={() => void send(e, "late")}
                />
              </div>
            </div>
          ))}
          {message ? (
            <p
              className={`font-body text-small font-semibold ${message.ok ? "text-accent" : "text-warning"}`}
            >
              {message.text}
            </p>
          ) : null}
        </div>
      </Card>
    </div>
  );
}
