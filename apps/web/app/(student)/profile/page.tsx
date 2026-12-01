"use client";
/**
 * Menu → View profile: photo (from Google), name (editable, online only),
 * email, department and class; students change batch / section through the
 * usual choose-class flow; a teacher also edits their contact details and
 * consultation hours (FAC-3, online only).
 */
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { classParts, profileForm, type MessageKey } from "@nfe/core";
import {
  Avatar,
  Button,
  Card,
  gradientBg,
  InfoBanner,
  KeyValueRow,
  SectionHeader,
  TextField,
} from "@nfe/ui/web";
import { runSync } from "@/lib/offline/runner";
import { useStudent } from "@/lib/offline/student-context";
import { useMe, useRoutineData, useSettings } from "@/lib/offline/use-local";
import { createClient } from "@/lib/supabase/client";
import { PageHeader } from "../_components/page-header";
import { FacultyContactForm } from "./faculty-contact-form";

export default function ProfilePage() {
  const { tr, stage, userId, online, locale } = useStudent();
  const router = useRouter();
  const me = useMe();
  const local = useRoutineData();
  const setting = useSettings();
  const [name, setName] = useState("");
  const [started, setStarted] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (started || !me) return;
    setStarted(true);
    setName(me.full_name ?? "");
  }, [me, started]);

  const department = setting("department");
  const parts = classParts(local.names, local.own);
  const student = me?.account_type === "student";

  async function save() {
    if (!userId) return;
    const parsed = profileForm.safeParse({ full_name: name });
    if (!parsed.success) {
      setError(tr((parsed.error.issues[0]?.message ?? "prof.err.name") as MessageKey));
      return;
    }
    setSaving(true);
    setError("");
    setSaved(false);
    const { error: e } = await createClient()
      .from("profiles")
      .update({ full_name: parsed.data.full_name })
      .eq("id", userId);
    setSaving(false);
    if (e) {
      setError(tr("prof.err.save"));
      return;
    }
    setSaved(true);
    await runSync("refresh");
  }

  if (stage !== "ready") {
    return (
      <>
        <PageHeader title={tr("prof.view")} />
        <Card>
          <p className="font-body text-body text-text-muted">{tr("ac.signIn")}</p>
        </Card>
      </>
    );
  }

  return (
    <>
      <PageHeader title={tr("prof.view")} />

      <div
        className="relative flex flex-col items-center gap-2 overflow-hidden rounded-card px-4 py-5 text-center text-white shadow-card"
        style={{ background: gradientBg("hero") }}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -left-10 h-36 w-36 rounded-full bg-white/10"
        />
        <span className="rounded-full border-2 border-white/70">
          <Avatar size={80} imageUrl={me?.avatar_url ?? undefined} label={me?.full_name ?? ""} />
        </span>
        <p className="font-display text-title font-bold">{me?.full_name || me?.email}</p>
        <p className="font-body text-small opacity-90">{me?.email}</p>
        <p className="font-body text-caption opacity-80">{tr("prof.photoHint")}</p>
      </div>

      <section className="flex flex-col gap-3">
        <SectionHeader title={tr("prof.personal")} />
        <Card>
          <div className="flex flex-col gap-3">
            {!online ? <InfoBanner icon="alert" tone="warning" title={tr("prof.offline")} /> : null}
            <TextField value={name} onChange={setName} label={tr("prof.name")} />
            {error ? <p className="font-body text-small text-danger">{error}</p> : null}
            {saved ? <p className="font-body text-small text-accent">{tr("prof.saved")}</p> : null}
            <Button
              label={tr("prof.save")}
              size="medium"
              disabled={saving || !online || name.trim() === (me?.full_name ?? "")}
              onClick={() => void save()}
            />
          </div>
        </Card>
      </section>

      <section className="flex flex-col gap-3">
        <SectionHeader title={tr("prof.class")} />
        <Card>
          <KeyValueRow
            label={tr("prof.department")}
            value={locale === "bn" ? department.name_bn : department.name_en}
          />
          {parts ? (
            <>
              <KeyValueRow label={tr("prof.batch")} value={parts.batch || "—"} />
              <KeyValueRow label={tr("prof.section")} value={parts.section || "—"} />
              {parts.lab ? <KeyValueRow label={tr("prof.lab")} value={parts.lab} /> : null}
            </>
          ) : (
            <KeyValueRow label={tr("prof.class")} value={tr("prof.classNone")} />
          )}
        </Card>
        {student ? (
          <Button
            label={tr("prof.changeClass")}
            variant="secondary"
            size="medium"
            onClick={() => router.push("/choose-class?change=1")}
          />
        ) : null}
      </section>

      {me?.account_type === "faculty" && me.faculty_id ? (
        <FacultyContactForm facultyId={me.faculty_id} />
      ) : null}
    </>
  );
}
