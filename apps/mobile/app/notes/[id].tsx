import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  localIsoDate,
  noteForm,
  studentCourseIds,
  t,
  type MessageKey,
  type NoteRow,
} from "@nfe/core";
import { Button, ChoiceChip, IconButton, Text, TextField, useTheme } from "@nfe/ui/native";
import { useAuth } from "../../src/auth/auth-provider";
import { useRoutineData } from "../../src/routine/use-routine-data";
import { newId, queueWrite } from "../../src/sync/outbox";
import { runSync } from "../../src/sync/runner";
import { useTables } from "../../src/sync/use-tables";

/**
 * N-12 note editor: title, course (or General) and text; saved offline
 * through the outbox. `id = "new"` starts a note (`?course=` preselects).
 */
export default function NoteEditorScreen() {
  const auth = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const local = useRoutineData();
  const tables = useTables(["notes"]);
  const params = useLocalSearchParams<{ id: string; course?: string }>();
  const locale = auth.locale;
  const tr = (key: MessageKey) => t(locale, key);
  const n = local.names;
  const userId = auth.stage === "ready" ? (auth.session?.user.id ?? null) : null;
  const isNew = params.id === "new";
  const existing = ((tables?.notes ?? []) as unknown as NoteRow[]).find(
    (r) => r.id === params.id && !r.deleted_at,
  );

  // Fill the form once the note is loaded (tables arrive after the first render).
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [courseId, setCourseId] = useState<string | null>(params.course || null);
  const [error, setError] = useState("");
  if (existing && loadedId !== existing.id) {
    setLoadedId(existing.id);
    setTitle(existing.title ?? "");
    setBody(existing.body);
    setCourseId(existing.course_id);
  }

  const courseIds = useMemo(() => {
    const ids = new Set(
      local.data && local.own
        ? studentCourseIds(local.data, local.own, localIsoDate(new Date()))
        : [],
    );
    if (courseId) ids.add(courseId);
    return [...ids].sort((a, b) =>
      n.courseCode(a).localeCompare(n.courseCode(b), undefined, { numeric: true }),
    );
  }, [local.data, local.own, courseId, n]);

  async function save() {
    if (!userId) return;
    const parsed = noteForm.safeParse({ course_id: courseId, title, body });
    if (!parsed.success) {
      setError(tr((parsed.error.issues[0]?.message ?? "nt.err.empty") as MessageKey));
      return;
    }
    await queueWrite("notes", "upsert", {
      id: existing?.id ?? newId(),
      user_id: userId,
      ...parsed.data,
      deleted_at: null,
    });
    void runSync("refresh");
    router.back();
  }

  const remove = () =>
    existing &&
    Alert.alert(tr("nt.delete"), tr("nt.deleteAsk"), [
      { text: tr("nt.cancel"), style: "cancel" },
      {
        text: tr("nt.delete"),
        style: "destructive",
        onPress: () =>
          void queueWrite("notes", "delete", { id: existing.id }).then(() => {
            void runSync("refresh");
            router.back();
          }),
      },
    ]);

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: theme.color.bg }}
      contentContainerStyle={{
        gap: 20,
        padding: theme.layout.screenPadding,
        paddingTop: insets.top + 16,
        paddingBottom: insets.bottom + 24,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <IconButton icon="back" label={tr("rt.back")} onPress={() => router.back()} />
        <Text variant="heading" header>
          {tr(isNew ? "nt.new" : "nt.edit")}
        </Text>
      </View>

      {!userId ? (
        <Text color="textMuted">{tr("nt.guest")}</Text>
      ) : (
        <>
          <View style={{ gap: 8 }}>
            <Text variant="smallStrong" color="textMuted">
              {tr("nt.course")}
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <ChoiceChip
                label={tr("nt.general")}
                selected={courseId === null}
                onPress={() => setCourseId(null)}
              />
              {courseIds.map((id) => (
                <ChoiceChip
                  key={id}
                  label={n.courseCode(id)}
                  selected={courseId === id}
                  onPress={() => setCourseId(id)}
                />
              ))}
            </View>
          </View>

          <View style={{ gap: 8 }}>
            <Text variant="smallStrong" color="textMuted">
              {tr("nt.titleField")}
            </Text>
            <TextField
              value={title}
              onChangeText={setTitle}
              label={tr("nt.titleField")}
              maxLength={120}
            />
          </View>

          <View style={{ gap: 8 }}>
            <Text variant="smallStrong" color="textMuted">
              {tr("nt.bodyField")}
            </Text>
            <TextField
              value={body}
              onChangeText={setBody}
              label={tr("nt.bodyField")}
              multiline
              maxLength={20_000}
            />
          </View>

          {error ? (
            <Text variant="small" color="danger">
              {error}
            </Text>
          ) : null}

          <Button label={tr("nt.save")} onPress={() => void save()} />
          {existing ? (
            <Button label={tr("nt.delete")} variant="secondary" onPress={remove} />
          ) : null}
        </>
      )}
    </ScrollView>
  );
}
