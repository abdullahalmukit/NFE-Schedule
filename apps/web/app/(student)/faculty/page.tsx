"use client";
/**
 * Faculty directory (FAC-2): every teacher in the local data, searchable by
 * initial, name, designation or department. Click → Teacher (screen 4).
 */
import Link from "next/link";
import { useMemo, useState } from "react";
import { directoryList, fill, localDigits, str, type DirectoryRow, type Row } from "@nfe/core";
import { Avatar, Card, Pill, TextField } from "@nfe/ui/web";
import { facultyPhotoUrl } from "@/lib/offline/photo";
import { useStudent } from "@/lib/offline/student-context";
import { useRoutineData } from "@/lib/offline/use-local";
import { PageHeader } from "../_components/page-header";

type Teacher = DirectoryRow & { row: Row };

export default function FacultyPage() {
  const { tr, locale } = useStudent();
  const local = useRoutineData();
  const [q, setQ] = useState("");
  const people = useMemo<Teacher[]>(
    () =>
      local.faculty.map((r) => ({
        id: str(r.id),
        initial: str(r.initial),
        full_name: str(r.full_name) || null,
        designation: str(r.designation) || null,
        department: str(r.department) || null,
        is_guest: r.is_guest === true,
        status: str(r.status),
        row: r,
      })),
    [local.faculty],
  );
  const list = useMemo(() => directoryList(people, q), [people, q]);

  return (
    <>
      <PageHeader
        title={tr("dir.title")}
        aside={
          <span className="font-body text-small text-text-muted">
            {fill(tr("dir.count"), { n: localDigits(list.length, locale) })}
          </span>
        }
      />
      <TextField
        value={q}
        onChange={setQ}
        label={tr("dir.search")}
        placeholder={tr("dir.search")}
        icon="search"
        type="search"
      />
      {!local.loaded ? null : people.length === 0 ? (
        <Card>
          <p className="font-body text-body text-text-muted">{tr("dir.none")}</p>
        </Card>
      ) : list.length === 0 ? (
        <p className="font-body text-body text-text-muted">
          {fill(tr("dir.empty"), { q: q.trim() })}
        </p>
      ) : (
        <Card padding="md">
          {list.map((p, i) => (
            <Link
              key={p.id}
              href={`/teacher/${p.id}`}
              className={`flex items-center gap-3 py-3 hover:opacity-80 ${i ? "border-t border-border" : ""}`}
            >
              <Avatar initial={p.initial} imageUrl={facultyPhotoUrl(p.row)} size={44} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-body text-body font-semibold">
                  {p.full_name || p.initial}
                </span>
                <span className="truncate font-body text-small text-text-muted">
                  {[
                    p.initial,
                    p.designation,
                    p.is_guest ? local.names.department(p.department) : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              {p.is_guest ? <Pill label={tr("dir.guest")} size="sm" /> : null}
            </Link>
          ))}
        </Card>
      )}
    </>
  );
}
