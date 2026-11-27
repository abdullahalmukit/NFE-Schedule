import { useEffect, useState } from "react";
import { Switch, View } from "react-native";
import {
  facultySelfForm,
  facultySelfValues,
  t,
  type FacultySelfInput,
  type Locale,
  type MessageKey,
} from "@nfe/core";
import { Button, Text, TextField, useTheme } from "@nfe/ui/native";
import { supabase } from "../lib/supabase";
import { runSync } from "../sync/runner";

type Status = "loading" | "ready" | "missing";

/**
 * FAC-3: a teacher edits their own phone, office room, consultation hours and
 * which contacts students see. Online only; the database keeps name,
 * initial, email and photo for the department office.
 */
export function FacultyContactForm(p: { facultyId: string; locale: Locale; online: boolean }) {
  const theme = useTheme();
  const tr = (key: MessageKey) => t(p.locale, key);
  const [status, setStatus] = useState<Status>("loading");
  const [email, setEmail] = useState("");
  const [form, setForm] = useState<FacultySelfInput>(facultySelfValues(null));
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const { data } = await supabase
        .from("faculty")
        .select("email, phone, office_room, consultation_hours, contact_visibility")
        .eq("id", p.facultyId)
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
  }, [p.facultyId, p.online]);

  const set = <K extends keyof FacultySelfInput>(key: K, value: FacultySelfInput[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setMessage(null);
  };

  async function save() {
    const parsed = facultySelfForm.safeParse(form);
    if (!parsed.success) {
      const key = `fp.err.${parsed.error.issues[0]?.message}` as MessageKey;
      setMessage({ ok: false, text: t(p.locale, key) === key ? tr("fp.failed") : tr(key) });
      return;
    }
    setSaving(true);
    const { data, error } = await supabase
      .from("faculty")
      .update(parsed.data)
      .eq("id", p.facultyId)
      .select("id");
    setSaving(false);
    if (error || !data?.length) return setMessage({ ok: false, text: tr("fp.failed") });
    setMessage({ ok: true, text: tr("fp.saved") });
    void runSync("refresh");
  }

  const toggle = (key: "show_email" | "show_phone" | "show_office_room", label: MessageKey) => (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <Text style={{ flex: 1 }}>{tr(label)}</Text>
      <Switch
        accessibilityLabel={tr(label)}
        value={form[key]}
        onValueChange={(v) => set(key, v)}
        trackColor={{ true: theme.color.accent, false: theme.color.border }}
      />
    </View>
  );

  return (
    <View style={{ gap: 16 }}>
      <View style={{ gap: 4 }}>
        <Text variant="heading" header>
          {tr("fp.title")}
        </Text>
        <Text variant="small" color="textMuted">
          {tr("fp.help")}
        </Text>
      </View>
      {status === "loading" ? <Text color="textMuted">{tr("fp.loading")}</Text> : null}
      {status === "missing" ? (
        <Text color="textMuted">{p.online ? tr("fp.notLinked") : tr("fp.offline")}</Text>
      ) : null}
      {status === "ready" ? (
        <>
          {email ? (
            <Text variant="small" color="textMuted">
              {`${tr("fp.email")}: ${email}`}
            </Text>
          ) : null}
          <View style={{ gap: 8 }}>
            <Text variant="smallStrong" color="textMuted">
              {tr("fp.phone")}
            </Text>
            <TextField
              label={tr("fp.phone")}
              value={form.phone}
              onChangeText={(v) => set("phone", v)}
              keyboardType="phone-pad"
              maxLength={20}
            />
          </View>
          <View style={{ gap: 8 }}>
            <Text variant="smallStrong" color="textMuted">
              {tr("fp.office")}
            </Text>
            <TextField
              label={tr("fp.office")}
              value={form.office_room}
              onChangeText={(v) => set("office_room", v)}
              maxLength={60}
            />
          </View>
          <View style={{ gap: 8 }}>
            <Text variant="smallStrong" color="textMuted">
              {tr("fp.hours")}
            </Text>
            <TextField
              label={tr("fp.hours")}
              value={form.consultation_hours}
              onChangeText={(v) => set("consultation_hours", v)}
              multiline
              maxLength={300}
            />
          </View>
          {toggle("show_email", "fp.showEmail")}
          {toggle("show_phone", "fp.showPhone")}
          {toggle("show_office_room", "fp.showOffice")}
          {message ? (
            <Text variant="small" color={message.ok ? "accent" : "danger"}>
              {message.text}
            </Text>
          ) : null}
          <Button
            label={tr("fp.save")}
            disabled={saving || !p.online}
            onPress={() => void save()}
          />
        </>
      ) : null}
    </View>
  );
}
