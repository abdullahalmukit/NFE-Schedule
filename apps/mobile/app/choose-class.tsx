import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { classChoices, fill, t, type MessageKey } from "@nfe/core";
import { Button, Card, ChoiceChip, InfoBanner, Text, useTheme } from "@nfe/ui/native";
import { useAuth } from "../src/auth/auth-provider";
import { supabase } from "../src/lib/supabase";
import { runSync } from "../src/sync/runner";
import { useSync } from "../src/sync/sync-provider";
import { useTables } from "../src/sync/use-tables";

type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : "");

/**
 * Screen 1 "Choose your class" (ONB-1, ONB-2): batch → section → lab group
 * chips from the synced routine data; "Batch not listed yet?" finishes sign-up
 * and waits for the routine. Also opened later to change the section (ONB-3,
 * `?change=1`); the server logs every change in `section_changes`. With
 * `?view=1` it only picks a section to look at (RT-4): nothing is saved, so it
 * works offline and for guests, and the Routine tab opens on that section.
 */
export default function ChooseClassScreen() {
  const auth = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sync = useSync();
  const { change, view } = useLocalSearchParams<{ change?: string; view?: string }>();
  const data = useTables(["batches", "sections", "lab_groups", "semesters"]);
  const [batchId, setBatchId] = useState<string | null>(auth.profile?.batch_id ?? null);
  const [sectionId, setSectionId] = useState<string | null>(auth.profile?.section_id ?? null);
  const [labGroupId, setLabGroupId] = useState<string | null>(auth.profile?.lab_group_id ?? null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const tr = (key: MessageKey) => t(auth.locale, key);

  const choices = useMemo(
    () =>
      classChoices(
        {
          batches: (data?.batches ?? []).map((b: Row) => ({
            id: str(b.id),
            code: str(b.code),
            status: str(b.status),
            deleted_at: str(b.deleted_at) || null,
          })),
          sections: (data?.sections ?? []).map((s: Row) => ({
            id: str(s.id),
            batch_id: str(s.batch_id),
            name: str(s.name),
            status: str(s.status),
            deleted_at: str(s.deleted_at) || null,
          })),
          labGroups: (data?.lab_groups ?? []).map((g: Row) => ({
            id: str(g.id),
            section_id: str(g.section_id),
            name: str(g.name),
            status: str(g.status),
            deleted_at: str(g.deleted_at) || null,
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

  if (auth.stage === "sign-in") return <Redirect href="/sign-in" />;
  if (auth.stage !== "ready" && !view) return <Redirect href="/" />;

  const semester = (data?.semesters ?? []).find((s: Row) => s.is_active === true);
  const batchCode = choices.batches.find((b) => b.id === batchId)?.code ?? "";
  const sectionName = choices.sections.find((s) => s.id === sectionId)?.name ?? "";

  async function save() {
    if (!sectionId) return;
    setSaving(true);
    setError("");
    const { error: e } = await supabase.rpc("choose_section", {
      p_section: sectionId,
      p_lab_group: labGroupId ?? undefined,
    });
    if (e) {
      setSaving(false);
      setError(tr("onb.err.save"));
      return;
    }
    await auth.refreshProfile();
    void runSync("refresh");
    router.replace("/");
  }

  function showSection() {
    if (!sectionId) return;
    router.navigate({
      pathname: "/routine",
      params: { section: sectionId, lab: labGroupId ?? "" },
    });
  }

  async function notListed() {
    if (!auth.session) return;
    setSaving(true);
    const { error: e } = await supabase
      .from("profiles")
      .update({ awaiting_routine: true })
      .eq("id", auth.session.user.id);
    setSaving(false);
    if (e) return setError(tr("onb.err.save"));
    await auth.refreshProfile();
    router.replace("/");
  }

  return (
    <ScrollView
      style={{ backgroundColor: theme.color.bg }}
      contentContainerStyle={{
        flexGrow: 1,
        gap: 24,
        padding: theme.layout.screenPadding,
        paddingTop: insets.top + 24,
        paddingBottom: insets.bottom + 20,
      }}
    >
      <View style={{ gap: 8 }}>
        {change || view ? null : (
          <Text variant="caption" color="textMuted">
            {tr("onb.step")}
          </Text>
        )}
        <Text variant="display" header>
          {tr(view ? "rt.changeSection" : change ? "onb.changeTitle" : "onb.title")}
        </Text>
        <Text color="textMuted">
          {fill(tr("onb.help"), { semester: str(semester?.name) || tr("onb.thisSemester") })}
        </Text>
      </View>

      {data && choices.batches.length === 0 ? (
        <Card>
          <Text color="textMuted">
            {tr(sync.freshness.kind === "never" ? "sync.never" : "onb.noBatches")}
          </Text>
        </Card>
      ) : null}

      {choices.batches.length ? (
        <View style={{ gap: 12 }}>
          <Text variant="heading">{tr("onb.batch")}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {choices.batches.map((b) => (
              <ChoiceChip
                key={b.id}
                label={b.code}
                selected={b.id === batchId}
                onPress={() => {
                  setBatchId(b.id);
                  setSectionId(null);
                  setLabGroupId(null);
                }}
              />
            ))}
          </View>
        </View>
      ) : null}

      {choices.sections.length ? (
        <View style={{ gap: 12 }}>
          <Text variant="heading">{fill(tr("onb.section"), { batch: batchCode })}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {choices.sections.map((s) => (
              <ChoiceChip
                key={s.id}
                label={s.name}
                selected={s.id === sectionId}
                onPress={() => {
                  setSectionId(s.id);
                  setLabGroupId(null);
                }}
              />
            ))}
          </View>
        </View>
      ) : null}

      {choices.labGroups.length ? (
        <View style={{ gap: 12 }}>
          <Text variant="heading">
            {fill(tr("onb.labGroup"), { section: `${batchCode}-${sectionName}` })}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {choices.labGroups.map((g) => (
              <ChoiceChip
                key={g.id}
                label={g.name}
                selected={g.id === labGroupId}
                onPress={() => setLabGroupId(g.id)}
              />
            ))}
          </View>
        </View>
      ) : null}

      {change || view ? null : (
        <InfoBanner
          icon="user"
          tone="warning"
          variant="outlined"
          title={tr("onb.notListed")}
          body={tr("onb.notListedBody")}
          onPress={sync.online && !saving ? () => void notListed() : undefined}
        />
      )}

      <View style={{ marginTop: "auto", gap: 8 }}>
        {error ? (
          <Text variant="small" color="danger">
            {error}
          </Text>
        ) : null}
        {view ? (
          <Button label={tr("rt.showRoutine")} disabled={!choices.canSave} onPress={showSection} />
        ) : (
          <Button
            label={sync.online ? tr(change ? "onb.save" : "onb.show") : tr("sync.needsInternet")}
            disabled={!choices.canSave || saving || !sync.online}
            onPress={() => void save()}
          />
        )}
        {change || view ? (
          <Button label={tr("md.cancel")} variant="secondary" onPress={() => router.back()} />
        ) : (
          <Text variant="caption" color="textMuted" style={{ textAlign: "center" }}>
            {tr("onb.later")}
          </Text>
        )}
      </View>
    </ScrollView>
  );
}
