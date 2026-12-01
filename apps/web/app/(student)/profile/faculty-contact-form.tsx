"use client";
/**
 * FAC-3 on the web: a teacher edits their own phone, office room,
 * consultation hours and which contacts students see. Online only; the
 * database keeps name, initial, email and photo for the department office.
 */
import { useEffect, useState } from "react";
import {
  facultySelfForm,
  facultySelfValues,
  type FacultySelfInput,
  type MessageKey,
} from "@nfe/core";
import { Button, Card, SectionHeader, TextField } from "@nfe/ui/web";
import { runSync } from "@/lib/offline/runner";
import { useStudent } from "@/lib/offline/student-context";
import { createClient } from "@/lib/supabase/client";
import { Field } from "../_components/post/field";
import { TextArea } from "../_components/post/text-area";

type Status = "loading" | "ready" | "missing";
type Toggle = "show_email" | "show_phone" | "show_office_room";

export function FacultyContactForm({ facultyId }: { facultyId: string }) {
  const { tr, online } = useStudent();
  const [status, setStatus] = useState<Status>("loading");
  const [email, setEmail] = useState("");
  const [form, setForm] = useState<FacultySelfInput>(facultySelfValues(null));
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const { data } = await createClient()
        .from("faculty")
        .select("email, phone, office_room, consultation_hours, contact_visibility")
        .eq("id", facultyId)
        .maybeSingle();
      if (!alive) return;
      if (!data) return setStatus("missing");
      setEmail(data.email ?? "");
      setForm(facultySelfValues(data));
      setStatus("ready");
    })();
    return () => {
      alive = false;
    };
  }, [facultyId, online]);

  const set = <K extends keyof FacultySelfInput>(key: K, value: FacultySelfInput[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setMessage(null);
  };

  async function save() {
    const parsed = facultySelfForm.safeParse(form);
    if (!parsed.success) {
      const key = `fp.err.${parsed.error.issues[0]?.message}` as MessageKey;
      setMessage({ ok: false, text: tr(key) === key ? tr("fp.failed") : tr(key) });
      return;
    }
    setSaving(true);
    const { data, error } = await createClient()
      .from("faculty")
      .update(parsed.data)
      .eq("id", facultyId)
      .select("id");
    setSaving(false);
    if (error || !data?.length) return setMessage({ ok: false, text: tr("fp.failed") });
    setMessage({ ok: true, text: tr("fp.saved") });
    void runSync("refresh");
  }

  const toggle = (key: Toggle, label: MessageKey) => (
    <label className="flex items-center gap-3 font-body text-body text-text">
      <span className="flex-1">{tr(label)}</span>
      <input
        type="checkbox"
        role="switch"
        className="h-5 w-5 accent-accent"
        checked={form[key]}
        onChange={(e) => set(key, e.target.checked)}
      />
    </label>
  );

  return (
    <section className="flex flex-col gap-3">
      <SectionHeader title={tr("fp.title")} />
      <Card>
        <div className="flex flex-col gap-4">
          <p className="font-body text-small text-text-muted">{tr("fp.help")}</p>
          {status === "loading" ? (
            <p className="font-body text-body text-text-muted">{tr("fp.loading")}</p>
          ) : null}
          {status === "missing" ? (
            <p className="font-body text-body text-text-muted">
              {online ? tr("fp.notLinked") : tr("fp.offline")}
            </p>
          ) : null}
          {status === "ready" ? (
            <>
              {email ? (
                <p className="font-body text-small text-text-muted">{`${tr("fp.email")}: ${email}`}</p>
              ) : null}
              <Field label={tr("fp.phone")}>
                <TextField
                  type="tel"
                  label={tr("fp.phone")}
                  value={form.phone}
                  onChange={(v) => set("phone", v)}
                />
              </Field>
              <Field label={tr("fp.office")}>
                <TextField
                  label={tr("fp.office")}
                  value={form.office_room}
                  onChange={(v) => set("office_room", v)}
                />
              </Field>
              <Field label={tr("fp.hours")}>
                <TextArea
                  label={tr("fp.hours")}
                  value={form.consultation_hours}
                  onChange={(v) => set("consultation_hours", v)}
                  maxLength={300}
                />
              </Field>
              {toggle("show_email", "fp.showEmail")}
              {toggle("show_phone", "fp.showPhone")}
              {toggle("show_office_room", "fp.showOffice")}
              {message ? (
                <p
                  className={`font-body text-small ${message.ok ? "text-accent" : "text-danger"}`}
                  role="status"
                >
                  {message.text}
                </p>
              ) : null}
              <Button
                label={tr("fp.save")}
                size="medium"
                disabled={saving || !online}
                onClick={() => void save()}
              />
            </>
          ) : null}
        </div>
      </Card>
    </section>
  );
}
