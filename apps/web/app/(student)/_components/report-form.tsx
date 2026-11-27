"use client";
/**
 * "Report wrong information" on the class sheet (ME-6): what is wrong, a few
 * words, Send. Signed-in users only, online only; the insert policy applies
 * the same switches and allows one open report per class, date and kind.
 */
import { useState } from "react";
import {
  canReport,
  ISSUE_KINDS,
  issueReportForm,
  issueReportRow,
  REPORT_MESSAGE_MAX,
  reportError,
  reportsOn,
  type IssueKind,
  type MessageKey,
  type RoutineEntry,
  type RoutineLocal,
} from "@nfe/core";
import { Button, ChoiceChip } from "@nfe/ui/web";
import { useStudent } from "@/lib/offline/student-context";
import { useSettings } from "@/lib/offline/use-local";
import { createClient } from "@/lib/supabase/client";

export function ReportForm(p: {
  entry: RoutineEntry;
  date: string;
  local: RoutineLocal;
  userId: string;
}) {
  const { tr, online } = useStudent();
  const setting = useSettings();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<IssueKind | "">("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  if (!reportsOn(p.local.flags, setting("support")) || !canReport(p.entry)) return null;

  if (sent) return <p className="font-body text-small text-text-muted">{tr("rep.sent")}</p>;
  if (!open) {
    return <Button label={tr("cs.report")} variant="secondary" onClick={() => setOpen(true)} />;
  }

  async function send() {
    const parsed = issueReportForm.safeParse({ kind, message });
    if (!parsed.success) {
      return setError(tr(`rep.err.${parsed.error.issues[0]?.message ?? "generic"}` as MessageKey));
    }
    setSaving(true);
    setError(null);
    const { error: e } = await createClient()
      .from("issue_reports")
      .insert(issueReportRow(p.userId, p.entry, p.date, parsed.data));
    setSaving(false);
    if (e) return setError(tr(`rep.err.${reportError(e)}` as MessageKey));
    setSent(true);
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="font-body text-small font-semibold text-text-muted">{tr("rep.title")}</p>
      <div className="flex flex-wrap gap-2">
        {ISSUE_KINDS.map((k) => (
          <ChoiceChip
            key={k}
            label={tr(`rep.kind.${k}`)}
            selected={kind === k}
            onClick={() => setKind(k)}
          />
        ))}
      </div>
      <label className="flex flex-col gap-1">
        <span className="font-body text-caption font-semibold text-text-muted">
          {tr(kind === "other" ? "rep.messageOther" : "rep.message")}
        </span>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={REPORT_MESSAGE_MAX}
          rows={3}
          className="rounded-xl border border-border bg-surface px-4 py-3 font-body text-body text-text outline-none focus:border-accent"
        />
      </label>
      <p className="font-body text-caption text-text-muted">{tr("rep.help")}</p>
      {error ? <p className="font-body text-small text-danger">{error}</p> : null}
      <div className="flex gap-2">
        <Button
          label={online ? tr("rep.send") : tr("sync.needsInternet")}
          disabled={saving || !online || !kind}
          onClick={() => void send()}
        />
        <Button label={tr("rep.cancel")} variant="secondary" onClick={() => setOpen(false)} />
      </div>
    </div>
  );
}
