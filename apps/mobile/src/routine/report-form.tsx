import { useState } from "react";
import { View } from "react-native";
import {
  canReport,
  ISSUE_KINDS,
  issueReportForm,
  issueReportRow,
  REPORT_MESSAGE_MAX,
  reportError,
  reportsOn,
  t,
  type IssueKind,
  type Locale,
  type MessageKey,
  type RoutineEntry,
} from "@nfe/core";
import { Button, ChoiceChip, Text, TextField } from "@nfe/ui/native";
import { supabase } from "../lib/supabase";
import { useSettings } from "../settings/use-settings";
import { useSync } from "../sync/sync-provider";
import type { RoutineLocal } from "./use-routine-data";

/**
 * "Report wrong information" on the class sheet (ME-6): what is wrong, a few
 * words, Send. Signed-in users only, online only; the insert policy applies
 * the same switches and allows one open report per class, date and kind.
 */
export function ReportForm(p: {
  entry: RoutineEntry;
  date: string;
  local: RoutineLocal;
  locale: Locale;
  userId: string;
}) {
  const sync = useSync();
  const setting = useSettings();
  const tr = (key: MessageKey) => t(p.locale, key);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<IssueKind | "">("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  if (!reportsOn(p.local.flags, setting("support")) || !canReport(p.entry)) return null;

  if (sent) {
    return (
      <Text variant="small" color="textMuted">
        {tr("rep.sent")}
      </Text>
    );
  }
  if (!open) {
    return <Button label={tr("cs.report")} variant="secondary" onPress={() => setOpen(true)} />;
  }

  async function send() {
    const parsed = issueReportForm.safeParse({ kind, message });
    if (!parsed.success) {
      return setError(tr(`rep.err.${parsed.error.issues[0]?.message ?? "generic"}` as MessageKey));
    }
    setSaving(true);
    setError(null);
    const { error: e } = await supabase
      .from("issue_reports")
      .insert(issueReportRow(p.userId, p.entry, p.date, parsed.data));
    setSaving(false);
    if (e) return setError(tr(`rep.err.${reportError(e)}` as MessageKey));
    setSent(true);
  }

  return (
    <View style={{ gap: 12 }}>
      <Text variant="smallStrong" color="textMuted">
        {tr("rep.title")}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {ISSUE_KINDS.map((k) => (
          <ChoiceChip
            key={k}
            label={tr(`rep.kind.${k}`)}
            selected={kind === k}
            onPress={() => setKind(k)}
          />
        ))}
      </View>
      <TextField
        label={tr(kind === "other" ? "rep.messageOther" : "rep.message")}
        value={message}
        onChangeText={setMessage}
        multiline
        maxLength={REPORT_MESSAGE_MAX}
      />
      <Text variant="caption" color="textMuted">
        {tr("rep.help")}
      </Text>
      {error ? (
        <Text variant="small" color="danger">
          {error}
        </Text>
      ) : null}
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Button
          label={sync.online ? tr("rep.send") : tr("sync.needsInternet")}
          disabled={saving || !sync.online || !kind}
          onPress={() => void send()}
          flex
        />
        <Button label={tr("rep.cancel")} variant="secondary" onPress={() => setOpen(false)} flex />
      </View>
    </View>
  );
}
