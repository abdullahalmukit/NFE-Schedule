"use client";
/** N-12 Notes (ME-3): the student's notes, filtered by course; New → editor. */
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  localIsoDate,
  noteHeading,
  notesList,
  shortDate,
  studentCourseIds,
  type NoteRow,
} from "@nfe/core";
import { Card, ChoiceChip } from "@nfe/ui/web";
import { useStudent } from "@/lib/offline/student-context";
import { useRoutineData, useTables } from "@/lib/offline/use-local";
import { PageHeader } from "../_components/page-header";

const NEW_LINK =
  "inline-flex h-12 items-center justify-center rounded-button bg-surface px-5 font-body text-body font-semibold hover:bg-surface-raised";

export default function NotesPage() {
  const { tr, locale, stage, userId: uid } = useStudent();
  const local = useRoutineData();
  const tables = useTables(["notes"]);
  const n = local.names;
  const userId = stage === "ready" ? uid : null;
  // undefined = all notes; "" = notes without a course.
  const [filter, setFilter] = useState<string | undefined>(undefined);

  const rows = useMemo(
    () => ((tables?.notes ?? []) as unknown as NoteRow[]).filter((r) => r.user_id === userId),
    [tables, userId],
  );
  // The student's courses plus any course that already has a note.
  const courseIds = useMemo(() => {
    const ids = new Set(
      local.data && local.own
        ? studentCourseIds(local.data, local.own, localIsoDate(new Date()))
        : [],
    );
    for (const r of notesList(rows)) if (r.course_id) ids.add(r.course_id);
    return [...ids].sort((a, b) =>
      n.courseCode(a).localeCompare(n.courseCode(b), undefined, { numeric: true }),
    );
  }, [local.data, local.own, rows, n]);
  const shown = notesList(rows, filter);
  const newHref = `/notes/new${filter ? `?course=${filter}` : ""}`;

  return (
    <>
      <PageHeader title={tr("nt.title")} />
      {!userId ? (
        <Card>
          <p className="font-body text-body text-text-muted">{tr("nt.guest")}</p>
        </Card>
      ) : (
        <>
          <p className="font-body text-body text-text-muted">{tr("nt.subtitle")}</p>
          <div className="flex gap-2 overflow-x-auto">
            <ChoiceChip
              label={tr("nt.all")}
              selected={filter === undefined}
              onClick={() => setFilter(undefined)}
            />
            {courseIds.map((id) => (
              <ChoiceChip
                key={id}
                label={n.courseCode(id)}
                selected={filter === id}
                onClick={() => setFilter(id)}
              />
            ))}
            <ChoiceChip
              label={tr("nt.general")}
              selected={filter === ""}
              onClick={() => setFilter("")}
            />
          </div>
          {shown.length ? (
            <div className="flex flex-col gap-3">
              {shown.map((note) => (
                <Link
                  key={note.id}
                  href={`/notes/${note.id}`}
                  className="flex flex-col gap-1 rounded-card bg-surface p-4 hover:bg-surface-raised"
                >
                  <span className="truncate font-body text-body font-semibold">
                    {noteHeading(note)}
                  </span>
                  {note.title && note.body.trim() ? (
                    <span className="line-clamp-2 font-body text-small text-text-muted">
                      {note.body.trim()}
                    </span>
                  ) : null}
                  <span className="font-body text-caption text-text-muted">
                    {[
                      note.course_id ? n.courseCode(note.course_id) : tr("nt.general"),
                      shortDate(note.updated_at.slice(0, 10), locale),
                    ].join(" · ")}
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <Card>
              <p className="font-body text-body text-text-muted">{tr("nt.none")}</p>
            </Card>
          )}
          <Link href={newHref} className={NEW_LINK}>
            {tr("nt.new")}
          </Link>
        </>
      )}
    </>
  );
}
