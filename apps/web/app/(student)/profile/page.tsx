"use client";
/** Menu → Edit (screen 7): the user's own name; online only. */
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { profileForm, type MessageKey } from "@nfe/core";
import { Button, Card, InfoBanner, TextField } from "@nfe/ui/web";
import { runSync } from "@/lib/offline/runner";
import { useStudent } from "@/lib/offline/student-context";
import { useMe } from "@/lib/offline/use-local";
import { createClient } from "@/lib/supabase/client";
import { PageHeader } from "../_components/page-header";

export default function ProfilePage() {
  const { tr, stage, userId, online } = useStudent();
  const router = useRouter();
  const me = useMe();
  const [name, setName] = useState("");
  const [started, setStarted] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (started || !me) return;
    setStarted(true);
    setName(me.full_name ?? "");
  }, [me, started]);

  async function save() {
    if (!userId) return;
    const parsed = profileForm.safeParse({ full_name: name });
    if (!parsed.success) {
      setError(tr((parsed.error.issues[0]?.message ?? "prof.err.name") as MessageKey));
      return;
    }
    setSaving(true);
    setError("");
    const { error: e } = await createClient()
      .from("profiles")
      .update({ full_name: parsed.data.full_name })
      .eq("id", userId);
    if (e) {
      setSaving(false);
      setError(tr("prof.err.save"));
      return;
    }
    await runSync("refresh");
    router.back();
  }

  return (
    <>
      <PageHeader title={tr("prof.title")} />
      {stage !== "ready" ? (
        <Card>
          <p className="font-body text-body text-text-muted">{tr("ac.signIn")}</p>
        </Card>
      ) : (
        <>
          {!online ? <InfoBanner icon="alert" tone="warning" title={tr("prof.offline")} /> : null}
          <div className="flex flex-col gap-2">
            <TextField value={name} onChange={setName} label={tr("prof.name")} />
            {error ? <p className="font-body text-small text-danger">{error}</p> : null}
          </div>
          <Button
            label={tr("prof.save")}
            disabled={saving || !online}
            onClick={() => void save()}
          />
        </>
      )}
    </>
  );
}
