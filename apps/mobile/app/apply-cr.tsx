import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
  t,
  type MessageKey,
  type RequestStatus,
} from "@nfe/core";
import {
  Button,
  Card,
  ChoiceChip,
  IconButton,
  InfoBanner,
  Pill,
  Text,
  TextField,
  useTheme,
} from "@nfe/ui/native";
import { useAuth } from "../src/auth/auth-provider";
import { supabase } from "../src/lib/supabase";
import { Field } from "../src/post/pickers";
import { shortDate } from "../src/routine/dates";
import { str, useRoutineData, type Row } from "../src/routine/use-routine-data";
import { useSettings } from "../src/settings/use-settings";
import { useSync } from "../src/sync/sync-provider";
import { useTables } from "../src/sync/use-tables";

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

/**
 * N-7 Apply as CR (CR-1, CR-6): batch → section (own section first; any
 * section when allowed), that section's CRs and the limit, message, phone and
 * email (both required: they show in the CR list profile),
 * then "My requests" with status and Withdraw. Online only; the server
 * (`apply_for_cr`) applies the same rules.
 */
export default function ApplyCrScreen() {
  const auth = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sync = useSync();
  const setting = useSettings();
  const local = useRoutineData();
  const tables = useTables(["batches", "sections", "lab_groups"]);
  const locale = auth.locale;
  const tr = (key: MessageKey) => t(locale, key);
  const policy = setting("cr.policy");
  const rules = crApplyRules(policy, featureOn(local.flags, "cr_apply"));
  const profile = auth.stage === "ready" ? auth.profile : null;
  const userId = auth.session?.user.id;

  const [batchId, setBatchId] = useState<string | null>(profile?.batch_id ?? null);
  const [sectionId, setSectionId] = useState<string | null>(profile?.section_id ?? null);
  const [message, setMessage] = useState("");
  const [phone, setPhone] = useState("");
  // Prefilled with the account email; the student may give another one.
  const [email, setEmail] = useState(profile?.email ?? "");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [mine, setMine] = useState<MyRequest[] | null>(null);

  const choices = useMemo(
    () =>
      classChoices(
        {
          batches: (tables?.batches ?? []).map((b: Row) => ({
            id: str(b.id),
            code: str(b.code),
            status: str(b.status),
          })),
          sections: (tables?.sections ?? []).map((s: Row) => ({
            id: str(s.id),
            batch_id: str(s.batch_id),
            name: str(s.name),
            status: str(s.status),
          })),
          labGroups: [],
        },
        { batchId, sectionId, labGroupId: null },
      ),
    [tables, batchId, sectionId],
  );

  const loadMine = useCallback(async () => {
    if (!userId || !sync.online) return;
    const { data } = await supabase
      .from("cr_requests")
      .select("id, section_id, status, review_note, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(20);
    if (data) setMine(data as MyRequest[]);
  }, [userId, sync.online]);
  useEffect(() => {
    void loadMine();
  }, [loadMine]);

  const ownOnly = rules ? !rules.anySection : false;
  const target = ownOnly ? (profile?.section_id ?? null) : sectionId;
  const semesterId = str(local.semester?.id);
  const crs = target
    ? crsOf(local.sectionCrs, target, semesterId, !policy.expire_with_semester)
    : [];
  const full = crs.length >= policy.max_per_section;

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
    const { error } = await supabase.rpc("apply_for_cr", {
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
    const { error } = await supabase
      .from("cr_requests")
      .update({ status: "withdrawn" })
      .eq("id", id);
    setNotice({ ok: !error, text: tr(error ? "cra.err.generic" : "cra.withdrawn") });
    void loadMine();
  }

  const body = () => {
    if (auth.stage !== "ready" || !userId) {
      return (
        <Card>
          <Text color="textMuted">{tr("cra.signIn")}</Text>
        </Card>
      );
    }
    if (profile?.account_type !== "student") {
      return (
        <Card>
          <Text color="textMuted">{tr("cra.studentsOnly")}</Text>
        </Card>
      );
    }
    if (!rules || !rules.open) {
      return (
        <Card>
          <Text color="textMuted">{tr("cra.closed")}</Text>
        </Card>
      );
    }
    return (
      <>
        {ownOnly ? (
          <Text color="textMuted">
            {tr("cra.ownOnly")}{" "}
            <Text variant="bodyStrong">{local.names.section(profile?.section_id)}</Text>
          </Text>
        ) : (
          <>
            <Field label={tr("cra.batch")}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {choices.batches.map((b) => (
                  <ChoiceChip
                    key={b.id}
                    label={b.code}
                    selected={b.id === batchId}
                    onPress={() => {
                      setBatchId(b.id);
                      setSectionId(null);
                    }}
                  />
                ))}
              </View>
            </Field>
            {choices.sections.length ? (
              <Field
                label={fill(tr("cra.section"), {
                  batch: choices.batches.find((b) => b.id === batchId)?.code ?? "",
                })}
              >
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {choices.sections.map((s) => (
                    <ChoiceChip
                      key={s.id}
                      label={s.name}
                      selected={s.id === sectionId}
                      onPress={() => setSectionId(s.id)}
                    />
                  ))}
                </View>
              </Field>
            ) : null}
          </>
        )}

        {target ? (
          <Card padding="md">
            <Text variant="small" color={full ? "warning" : "textMuted"}>
              {crs.length
                ? fill(tr("cra.current"), {
                    n: localDigits(crs.length, locale),
                    max: localDigits(policy.max_per_section, locale),
                    names: crs.map((c) => c.full_name || "—").join(" · "),
                  })
                : fill(tr("cra.noneYet"), { max: localDigits(policy.max_per_section, locale) })}
            </Text>
            {full ? (
              <Text variant="small" color="warning" style={{ marginTop: 4 }}>
                {fill(tr("cra.full"), { max: localDigits(policy.max_per_section, locale) })}
              </Text>
            ) : null}
          </Card>
        ) : null}

        <Field label={tr(rules.requireMessage ? "cra.messageRequired" : "cra.message")}>
          <TextField
            value={message}
            onChangeText={setMessage}
            label={tr("cra.message")}
            placeholder={tr("cra.messagePlaceholder")}
            multiline
            maxLength={500}
          />
        </Field>
        <Field label={tr("cra.phone")}>
          <TextField
            value={phone}
            onChangeText={setPhone}
            label={tr("cra.phone")}
            keyboardType="phone-pad"
            maxLength={20}
          />
        </Field>
        <Field label={tr("cra.email")}>
          <TextField
            value={email}
            onChangeText={setEmail}
            label={tr("cra.email")}
            keyboardType="email-address"
            maxLength={254}
          />
          <Text variant="caption" color="textMuted">
            {tr("cra.phoneHelp")}
          </Text>
        </Field>

        <Button
          label={sync.online ? tr(saving ? "cra.sending" : "cra.submit") : tr("sync.needsInternet")}
          disabled={!sync.online || saving || !target}
          onPress={() => void submit()}
        />
      </>
    );
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.color.bg }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          gap: 20,
          padding: theme.layout.screenPadding,
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 32,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <IconButton icon="back" label={tr("rt.back")} onPress={() => router.back()} />
          <Text variant="heading" header>
            {tr("cra.title")}
          </Text>
        </View>
        <Text color="textMuted">{tr("cra.help")}</Text>

        {notice ? (
          <InfoBanner
            icon={notice.ok ? "check" : "alert"}
            tone={notice.ok ? "accent" : "warning"}
            title={notice.text}
          />
        ) : null}

        {body()}

        {auth.stage === "ready" ? (
          <View style={{ gap: 8 }}>
            <Text variant="heading">{tr("cra.mine")}</Text>
            {!sync.online ? (
              <Text variant="small" color="textMuted">
                {tr("cra.offline")}
              </Text>
            ) : mine && mine.length ? (
              <Card padding="md">
                {mine.map((r, i) => (
                  <View
                    key={r.id}
                    style={{
                      paddingVertical: 12,
                      gap: 6,
                      borderTopWidth: i ? 1 : 0,
                      borderTopColor: theme.color.border,
                    }}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <Text variant="bodyStrong" style={{ flex: 1 }}>
                        {local.names.section(r.section_id)}
                      </Text>
                      <Pill
                        size="sm"
                        tone={TONE[r.status]}
                        label={tr(`cra.status.${r.status}` as MessageKey)}
                      />
                    </View>
                    <Text variant="caption" color="textMuted">
                      {shortDate(localIsoDate(new Date(r.created_at)), locale)}
                    </Text>
                    {r.review_note ? (
                      <Text variant="small" color="textMuted">
                        {fill(tr("cra.note"), { note: r.review_note })}
                      </Text>
                    ) : null}
                    {r.status === "pending" ? (
                      <View style={{ alignSelf: "flex-start" }}>
                        <Button
                          label={tr("cra.withdraw")}
                          variant="secondary"
                          size="medium"
                          onPress={() => void withdraw(r.id)}
                        />
                      </View>
                    ) : null}
                  </View>
                ))}
              </Card>
            ) : mine ? (
              <Text variant="small" color="textMuted">
                {tr("cra.noRequests")}
              </Text>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
