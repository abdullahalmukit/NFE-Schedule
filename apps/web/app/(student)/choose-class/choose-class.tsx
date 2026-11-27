"use client";
/**
 * Screen 1 "Choose your class" on the web (ONB-1…3): batch → section → lab
 * group chips from the local data; "Batch not listed yet?" finishes sign-up
 * and waits for the routine. `?change=1` changes the section (online; the
 * server logs it), `?view=1` only picks a section to look at (RT-4, saves
 * nothing, works for guests and offline).
 */
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { classChoices, fill, str } from "@nfe/core";
import { Button, Card, ChoiceChip, InfoBanner } from "@nfe/ui/web";
import { runSync } from "@/lib/offline/runner";
import { useStudent } from "@/lib/offline/student-context";
import { useMe, useTables } from "@/lib/offline/use-local";
import { createClient } from "@/lib/supabase/client";

type Row = Record<string, unknown>;

export function ChooseClass() {
  const { tr, stage, userId, online, freshness } = useStudent();
  const router = useRouter();
  const params = useSearchParams();
  const change = params.get("change") === "1";
  const view = params.get("view") === "1";
  const me = useMe();
  const data = useTables(["batches", "sections", "lab_groups", "semesters"]);
  const [batchId, setBatchId] = useState<string | null>(null);
  const [sectionId, setSectionId] = useState<string | null>(null);
  const [labGroupId, setLabGroupId] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Start from the student's own class once the profile is known.
  useEffect(() => {
    if (started || !me) return;
    setStarted(true);
    setBatchId(me.batch_id);
    setSectionId(me.section_id);
    setLabGroupId(me.lab_group_id);
  }, [me, started]);

  const choices = useMemo(
    () =>
      classChoices(
        {
          batches: (data?.batches ?? []).map((b: Row) => ({
            id: str(b.id),
            code: str(b.code),
            status: str(b.status),
          })),
          sections: (data?.sections ?? []).map((s: Row) => ({
            id: str(s.id),
            batch_id: str(s.batch_id),
            name: str(s.name),
            status: str(s.status),
          })),
          labGroups: (data?.lab_groups ?? []).map((g: Row) => ({
            id: str(g.id),
            section_id: str(g.section_id),
            name: str(g.name),
            status: str(g.status),
          })),
        },
        { batchId, sectionId, labGroupId },
      ),
    [data, batchId, sectionId, labGroupId],
  );

  // A single section or lab group is chosen for the student.
  useEffect(() => {
    if (choices.sections.length === 1 && sectionId !== choices.sections[0]!.id)
      setSectionId(choices.sections[0]!.id);
  }, [choices.sections, sectionId]);
  useEffect(() => {
    if (choices.labGroups.length === 1 && labGroupId !== choices.labGroups[0]!.id)
      setLabGroupId(choices.labGroups[0]!.id);
  }, [choices.labGroups, labGroupId]);

  const semester = (data?.semesters ?? []).find((s: Row) => s.is_active === true);
  const batchCode = choices.batches.find((b) => b.id === batchId)?.code ?? "";
  const sectionName = choices.sections.find((s) => s.id === sectionId)?.name ?? "";
  const canWrite = stage === "ready" && Boolean(userId);

  async function save() {
    if (!sectionId) return;
    setSaving(true);
    setError("");
    const { error: e } = await createClient().rpc("choose_section", {
      p_section: sectionId,
      p_lab_group: labGroupId ?? undefined,
    });
    if (e) {
      setSaving(false);
      setError(tr("onb.err.save"));
      return;
    }
    await runSync("refresh");
    router.replace("/");
  }

  async function notListed() {
    if (!userId) return;
    setSaving(true);
    const { error: e } = await createClient()
      .from("profiles")
      .update({ awaiting_routine: true })
      .eq("id", userId);
    setSaving(false);
    if (e) return setError(tr("onb.err.save"));
    await runSync("refresh");
    router.replace("/");
  }

  return (
    <div className="flex min-h-[70vh] flex-col gap-6">
      <div className="flex flex-col gap-2">
        {change || view ? null : (
          <p className="font-body text-caption text-text-muted">{tr("onb.step")}</p>
        )}
        <h1 className="font-display text-display font-bold">
          {tr(view ? "rt.changeSection" : change ? "onb.changeTitle" : "onb.title")}
        </h1>
        <p className="font-body text-body text-text-muted">
          {fill(tr("onb.help"), { semester: str(semester?.name) || tr("onb.thisSemester") })}
        </p>
      </div>

      {data && choices.batches.length === 0 ? (
        <Card>
          <p className="font-body text-body text-text-muted">
            {tr(freshness.kind === "never" ? "sync.never" : "onb.noBatches")}
          </p>
        </Card>
      ) : null}

      {choices.batches.length ? (
        <section className="flex flex-col gap-3">
          <h2 className="font-body text-heading font-semibold">{tr("onb.batch")}</h2>
          <div className="flex flex-wrap gap-2">
            {choices.batches.map((b) => (
              <ChoiceChip
                key={b.id}
                label={b.code}
                selected={b.id === batchId}
                onClick={() => {
                  setBatchId(b.id);
                  setSectionId(null);
                  setLabGroupId(null);
                }}
              />
            ))}
          </div>
        </section>
      ) : null}

      {choices.sections.length ? (
        <section className="flex flex-col gap-3">
          <h2 className="font-body text-heading font-semibold">
            {fill(tr("onb.section"), { batch: batchCode })}
          </h2>
          <div className="flex flex-wrap gap-2">
            {choices.sections.map((s) => (
              <ChoiceChip
                key={s.id}
                label={s.name}
                selected={s.id === sectionId}
                onClick={() => {
                  setSectionId(s.id);
                  setLabGroupId(null);
                }}
              />
            ))}
          </div>
        </section>
      ) : null}

      {choices.labGroups.length ? (
        <section className="flex flex-col gap-3">
          <h2 className="font-body text-heading font-semibold">
            {fill(tr("onb.labGroup"), { section: `${batchCode}-${sectionName}` })}
          </h2>
          <div className="flex flex-wrap gap-2">
            {choices.labGroups.map((g) => (
              <ChoiceChip
                key={g.id}
                label={g.name}
                selected={g.id === labGroupId}
                onClick={() => setLabGroupId(g.id)}
              />
            ))}
          </div>
        </section>
      ) : null}

      {change || view || !canWrite ? null : (
        <InfoBanner
          icon="user"
          tone="warning"
          variant="outlined"
          title={tr("onb.notListed")}
          body={tr("onb.notListedBody")}
          onClick={online && !saving ? () => void notListed() : undefined}
        />
      )}

      <div className="mt-auto flex flex-col gap-2">
        {error ? <p className="font-body text-small text-danger">{error}</p> : null}
        {view || !canWrite ? (
          <Button
            label={tr("rt.showRoutine")}
            disabled={!choices.canSave}
            onClick={() =>
              sectionId && router.push(`/routine?section=${sectionId}&lab=${labGroupId ?? ""}`)
            }
          />
        ) : (
          <Button
            label={online ? tr(change ? "onb.save" : "onb.show") : tr("sync.needsInternet")}
            disabled={!choices.canSave || saving || !online}
            onClick={() => void save()}
          />
        )}
        {change || view ? (
          <Button label={tr("md.cancel")} variant="secondary" onClick={() => router.back()} />
        ) : (
          <p className="text-center font-body text-caption text-text-muted">{tr("onb.later")}</p>
        )}
      </div>
    </div>
  );
}
