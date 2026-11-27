"use client";
/**
 * N-12 note editor: title, course (or General) and text; saved offline
 * through the outbox. `/notes/new` starts a note (`?course=` preselects).
 */
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { localIsoDate, noteForm, studentCourseIds, type MessageKey, type NoteRow } from "@nfe/core";
import { Button, Card, ChoiceChip, TextField } from "@nfe/ui/web";
import { queueWrite } from "@/lib/offline/outbox";
import { runSync } from "@/lib/offline/runner";
import { useStudent } from "@/lib/offline/student-context";
import { useRoutineData, useTables } from "@/lib/offline/use-local";
import { PageHeader } from "../../_components/page-header";

export function NoteEditor() {
  const { tr, stage, userId: uid } = useStudent();
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const local = useRoutineData();
  const tables = useTables(["notes"]);
  const n = local.names;
  const userId = stage === "ready" ? uid : null;
  const isNew = id === "new";
  const existing = ((tables?.notes ?? []) as unknown as NoteRow[]).find(
    (r) => r.id === id && !r.deleted_at,
  );

  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [courseId, setCourseId] = useState<string | null>(params.get("course") || null);
  const [error, setError] = useState("");
  // Fill the form once the note is loaded (tables arrive after the first render).
  useEffect(() => {
    if (!existing || loadedId === existing.id) return;
    setLoadedId(existing.id);
    setTitle(existing.title ?? "");
    setBody(existing.body);
    setCourseId(existing.course_id);
  }, [existing, loadedId]);

  const courseIds = useMemo(() => {
    const ids = new Set(
      local.data && local.own
        ? studentCourseIds(local.data, local.own, localIsoDate(new Date()))
        : [],
    );
    if (courseId) ids.add(courseId);
    return [...ids].sort((a, b) =>
      n.courseCode(a).localeCompare(n.courseCode(b), undefined, { numeric: true }),
    );
  }, [local.data, local.own, courseId, n]);

  async function save() {
    if (!userId) return;
    const parsed = noteForm.safeParse({ course_id: courseId, title, body });
    if (!parsed.success) {
      setError(tr((parsed.error.issues[0]?.message ?? "nt.err.empty") as MessageKey));
      return;
    }
    await queueWrite("notes", "upsert", {
      id: existing?.id ?? crypto.randomUUID(),
      user_id: userId,
      ...parsed.data,
      deleted_at: null,
    });
    void runSync("refresh");
    router.push("/notes");
  }

  async function remove() {
    if (!existing || !window.confirm(tr("nt.deleteAsk"))) return;
    await queueWrite("notes", "delete", { id: existing.id });
    void runSync("refresh");
    router.push("/notes");
  }

  return (
    <>
      <PageHeader title={tr(isNew ? "nt.new" : "nt.edit")} />
      {!userId ? (
        <Card>
          <p className="font-body text-body text-text-muted">{tr("nt.guest")}</p>
        </Card>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <p className="font-body text-small font-semibold text-text-muted">{tr("nt.course")}</p>
            <div className="flex flex-wrap gap-2">
              <ChoiceChip
                label={tr("nt.general")}
                selected={courseId === null}
                onClick={() => setCourseId(null)}
              />
              {courseIds.map((c) => (
                <ChoiceChip
                  key={c}
                  label={n.courseCode(c)}
                  selected={courseId === c}
                  onClick={() => setCourseId(c)}
                />
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <p className="font-body text-small font-semibold text-text-muted">
              {tr("nt.titleField")}
            </p>
            <TextField value={title} onChange={setTitle} label={tr("nt.titleField")} />
          </div>
          <label className="flex flex-col gap-2">
            <span className="font-body text-small font-semibold text-text-muted">
              {tr("nt.bodyField")}
            </span>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={20_000}
              rows={10}
              className="min-h-[160px] rounded-xl border border-border bg-surface px-4 py-3 font-body text-body text-text outline-none focus:border-accent"
            />
          </label>
          {error ? <p className="font-body text-small text-danger">{error}</p> : null}
          <Button label={tr("nt.save")} onClick={() => void save()} />
          {existing ? (
            <Button label={tr("nt.delete")} variant="secondary" onClick={() => void remove()} />
          ) : null}
        </>
      )}
    </>
  );
}
