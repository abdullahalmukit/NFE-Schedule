"use client";
/**
 * N-4 search (RT-5): one field, results grouped Teachers, Courses, Rooms,
 * Sections, from local data. A section opens its routine, a teacher, course
 * or room its page.
 */
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { fill, searchRoutine, type MessageKey, type SearchItem } from "@nfe/core";
import { SettingsGroup, SettingsRow, TextField } from "@nfe/ui/web";
import { useStudent } from "@/lib/offline/student-context";
import { useRoutineData } from "@/lib/offline/use-local";
import { PageHeader } from "../_components/page-header";

export default function SearchPage() {
  const { tr } = useStudent();
  const router = useRouter();
  const local = useRoutineData();
  const [q, setQ] = useState("");
  const groups = useMemo(() => searchRoutine(q, local.searchItems), [q, local.searchItems]);

  const open = (it: SearchItem) => {
    if (it.kind === "section") router.push(`/routine?section=${it.id}&lab=`);
    else router.push(`/${it.kind}/${it.id}`);
  };

  return (
    <>
      <PageHeader title={tr("search.title")} />
      <TextField
        value={q}
        onChange={setQ}
        label={tr("search.title")}
        placeholder={tr("search.placeholder")}
        icon="search"
        type="search"
      />
      {!q.trim() ? (
        <p className="font-body text-small text-text-muted">{tr("search.hint")}</p>
      ) : groups.length === 0 ? (
        <p className="font-body text-body text-text-muted">
          {fill(tr("search.empty"), { q: q.trim() })}
        </p>
      ) : (
        groups.map((g) => (
          <SettingsGroup key={g.kind} title={tr(`search.group.${g.kind}`).toUpperCase()}>
            {g.items.map((it) => (
              <SettingsRow
                key={it.id}
                title={it.label}
                subtitle={
                  it.kind === "room" && it.detail
                    ? tr(`room.type.${it.detail}` as MessageKey)
                    : it.detail || undefined
                }
                onClick={() => open(it)}
              />
            ))}
          </SettingsGroup>
        ))
      )}
    </>
  );
}
