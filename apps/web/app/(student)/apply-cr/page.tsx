"use client";
/**
 * N-7 Apply as CR (CR-1, CR-6), as on the phone: batch → section (own section
 * first; any section when allowed), that section's CRs and the limit, message,
 * phone and email (both required: they show in the CR list profile), then
 * "My requests" with status and Withdraw. Online only; the
 * server (`apply_for_cr`) applies the same rules.
 */
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  classChoices,
  crApplyError,
  crApplyForm,
  crApplyRules,
  crsOf,
  featureOn,
  fill,
  localDigits,
  localIsoDate,
  shortDate,
  str,
  type MessageKey,
  type RequestStatus,
} from "@nfe/core";
import { Button, Card, IconButton, InfoBanner, Pill, TextField } from "@nfe/ui/web";
import { useStudent } from "@/lib/offline/student-context";
import { useMe, useRoutineData, useSettings, useTables } from "@/lib/offline/use-local";
import { createClient } from "@/lib/supabase/client";
import { Chips } from "../_components/post/chips";
import { Field } from "../_components/post/field";
import { TextArea } from "../_components/post/text-area";

interface MyRequest {
  id: string;
  section_id: string;
  status: RequestStatus;
  review_note: string | null;
  created_at: string;
}

const TONE = {
  pending: "warning",
  approved: "accent",
  rejected: "danger",
  withdrawn: "neutral",
} as const;

const TABLES = ["batches", "sections"] as const;

export default function ApplyCrPage() {
  const { tr, locale, stage, userId, online } = useStudent();
  const router = useRouter();
  const setting = useSettings();
  const local = useRoutineData();
  const me = useMe();
  const tables = useTables(TABLES);
  const policy = setting("cr.policy");
  const rules = crApplyRules(policy, featureOn(local.flags, "cr_apply"));
  const profile = stage === "ready" ? me : null;

  const [batchId, setBatchId] = useState<string | null>(null);
  const [sectionId, setSectionId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [phone, setPhone] = useState("");
  // null = the account email (the profile arrives after the first render).
  const [typedEmail, setTypedEmail] = useState<string | null>(null);
  const email = typedEmail ?? profile?.email ?? "";
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [mine, setMine] = useState<MyRequest[] | null>(null);

  // Own batch and section first (the profile arrives after the first render).
  const pickedBatch = batchId ?? profile?.batch_id ?? null;
  const pickedSection = sectionId ?? (batchId ? null : (profile?.section_id ?? null));

  const choices = useMemo(
    () =>
      classChoices(
        {
          batches: (tables?.batches ?? []).map((b) => ({
            id: str(b.id),
            code: str(b.code),
            status: str(b.status),
          })),
          sections: (tables?.sections ?? []).map((s) => ({
            id: str(s.id),
            batch_id: str(s.batch_id),
            name: str(s.name),
            status: str(s.status),
          })),
          labGroups: [],
        },
        { batchId: pickedBatch, sectionId: pickedSection, labGroupId: null },
      ),
    [tables, pickedBatch, pickedSection],
  );

  const loadMine = useCallback(async () => {
    if (!userId || !online) return;
    const { data } = await createClient()
      .from("cr_requests")
      .select("id, section_id, status, review_note, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(20);
    if (data) setMine(data as MyRequest[]);
  }, [userId, online]);
  useEffect(() => {
    void loadMine();
  }, [loadMine]);

  const ownOnly = rules ? !rules.anySection : false;
  const target = ownOnly ? (profile?.section_id ?? null) : pickedSection;
  const semesterId = str(local.semester?.id);
  const crs = target
    ? crsOf(local.sectionCrs, target, semesterId, !policy.expire_with_semester)
    : [];
  const full = crs.length >= policy.max_per_section;
  const max = localDigits(policy.max_per_section, locale);

  async function submit() {
    if (!target) return;
    const parsed = crApplyForm(rules?.requireMessage ?? false).safeParse({
      section_id: target,
      message,
      phone,
      email,
    });
    if (!parsed.success) {
      // Form codes match the server hints.
      const key = crApplyError(parsed.error.issues[0]?.message);
      return setNotice({ ok: false, text: tr(`cra.err.${key}` as MessageKey) });
    }
    setSaving(true);
    setNotice(null);
    const { error } = await createClient().rpc("apply_for_cr", {
      p_section: parsed.data.section_id,
      p_message: parsed.data.message ?? undefined,
      p_phone: parsed.data.phone,
      p_email: parsed.data.email,
    });
    setSaving(false);
    if (error) {
      return setNotice({
        ok: false,
        text: tr(`cra.err.${crApplyError(error.hint)}` as MessageKey),
      });
    }
    setMessage("");
    setNotice({ ok: true, text: tr("cra.sent") });
    void loadMine();
  }

  async function withdraw(id: string) {
    const { error } = await createClient()
      .from("cr_requests")
      .update({ status: "withdrawn" })
      .eq("id", id);
    setNotice({ ok: !error, text: tr(error ? "cra.err.generic" : "cra.withdrawn") });
    void loadMine();
  }

  const body = () => {
    if (stage !== "ready" || !userId) {
      return (
        <Card>
          <p className="font-body text-body text-text-muted">{tr("cra.signIn")}</p>
        </Card>
      );
    }
    if (profile?.account_type !== "student") {
      return (
        <Card>
          <p className="font-body text-body text-text-muted">{tr("cra.studentsOnly")}</p>
        </Card>
      );
    }
    if (!rules || !rules.open) {
      return (
        <Card>
          <p className="font-body text-body text-text-muted">{tr("cra.closed")}</p>
        </Card>
      );
    }
    return (
      <>
        {ownOnly ? (
          <p className="font-body text-body text-text-muted">
            {tr("cra.ownOnly")}{" "}
            <span className="font-semibold text-text">
              {local.names.section(profile?.section_id)}
            </span>
          </p>
        ) : (
          <>
            <Field label={tr("cra.batch")}>
              <Chips
                options={choices.batches.map((b) => ({ value: b.id, label: b.code }))}
                value={pickedBatch}
                onChange={(id) => {
                  setBatchId(id);
                  setSectionId(null);
                }}
              />
            </Field>
            {choices.sections.length ? (
              <Field
                label={fill(tr("cra.section"), {
                  batch: choices.batches.find((b) => b.id === pickedBatch)?.code ?? "",
                })}
              >
                <Chips
                  options={choices.sections.map((s) => ({ value: s.id, label: s.name }))}
                  value={pickedSection}
                  onChange={setSectionId}
                />
              </Field>
            ) : null}
          </>
        )}

        {target ? (
          <Card padding="md">
            <p className={`font-body text-small ${full ? "text-warning" : "text-text-muted"}`}>
              {crs.length
                ? fill(tr("cra.current"), {
                    n: localDigits(crs.length, locale),
                    max,
                    names: crs.map((c) => c.full_name || "—").join(" · "),
                  })
                : fill(tr("cra.noneYet"), { max })}
            </p>
            {full ? (
              <p className="mt-1 font-body text-small text-warning">
                {fill(tr("cra.full"), { max })}
              </p>
            ) : null}
          </Card>
        ) : null}

        <Field label={tr(rules.requireMessage ? "cra.messageRequired" : "cra.message")}>
          <TextArea
            value={message}
            onChange={setMessage}
            label={tr("cra.message")}
            maxLength={500}
          />
        </Field>
        <Field label={tr("cra.phone")}>
          <TextField value={phone} onChange={setPhone} label={tr("cra.phone")} type="tel" />
        </Field>
        <Field label={tr("cra.email")}>
          <TextField value={email} onChange={setTypedEmail} label={tr("cra.email")} type="email" />
          <p className="font-body text-caption text-text-muted">{tr("cra.phoneHelp")}</p>
        </Field>

        <Button
          label={online ? tr(saving ? "cra.sending" : "cra.submit") : tr("sync.needsInternet")}
          disabled={!online || saving || !target}
          onClick={() => void submit()}
        />
      </>
    );
  };

  return (
    <>
      <div className="flex items-center gap-3">
        <IconButton icon="back" label={tr("rt.back")} onClick={() => router.back()} />
        <h1 className="font-display text-heading font-bold">{tr("cra.title")}</h1>
      </div>
      <p className="font-body text-body text-text-muted">{tr("cra.help")}</p>

      {notice ? (
        <InfoBanner
          icon={notice.ok ? "check" : "alert"}
          tone={notice.ok ? "accent" : "warning"}
          title={notice.text}
        />
      ) : null}

      {body()}

      {stage === "ready" ? (
        <div className="flex flex-col gap-2">
          <h2 className="font-display text-heading font-bold">{tr("cra.mine")}</h2>
          {!online ? (
            <p className="font-body text-small text-text-muted">{tr("cra.offline")}</p>
          ) : mine && mine.length ? (
            <Card padding="md">
              {mine.map((r, i) => (
                <div
                  key={r.id}
                  className={`flex flex-col gap-1.5 py-3 ${i ? "border-t border-border" : ""}`}
                >
                  <div className="flex items-center gap-2">
                    <p className="flex-1 font-body text-body font-semibold">
                      {local.names.section(r.section_id)}
                    </p>
                    <Pill
                      size="sm"
                      tone={TONE[r.status]}
                      label={tr(`cra.status.${r.status}` as MessageKey)}
                    />
                  </div>
                  <p className="font-body text-caption text-text-muted">
                    {shortDate(localIsoDate(new Date(r.created_at)), locale)}
                  </p>
                  {r.review_note ? (
                    <p className="font-body text-small text-text-muted">
                      {fill(tr("cra.note"), { note: r.review_note })}
                    </p>
                  ) : null}
                  {r.status === "pending" ? (
                    <div className="self-start">
                      <Button
                        label={tr("cra.withdraw")}
                        variant="secondary"
                        size="medium"
                        onClick={() => void withdraw(r.id)}
                      />
                    </div>
                  ) : null}
                </div>
              ))}
            </Card>
          ) : mine ? (
            <p className="font-body text-small text-text-muted">{tr("cra.noRequests")}</p>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
