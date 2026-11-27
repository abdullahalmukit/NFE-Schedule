import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  localIsoDate,
  noteHeading,
  notesList,
  studentCourseIds,
  t,
  type MessageKey,
  type NoteRow,
} from "@nfe/core";
import { Button, Card, ChoiceChip, IconButton, Text, useTheme } from "@nfe/ui/native";
import { useAuth } from "../../src/auth/auth-provider";
import { shortDate } from "../../src/routine/dates";
import { useRoutineData } from "../../src/routine/use-routine-data";
import { useTables } from "../../src/sync/use-tables";

/** N-12 Notes (ME-3): the student's notes, filtered by course; New → editor. */
export default function NotesScreen() {
  const auth = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const local = useRoutineData();
  const tables = useTables(["notes"]);
  const locale = auth.locale;
  const tr = (key: MessageKey) => t(locale, key);
  const n = local.names;
  const userId = auth.stage === "ready" ? (auth.session?.user.id ?? null) : null;
  // undefined = all notes; "" = notes without a course.
  const [filter, setFilter] = useState<string | undefined>(undefined);

  const rows = useMemo(
    () => ((tables?.notes ?? []) as unknown as NoteRow[]).filter((r) => r.user_id === userId),
    [tables, userId],
  );
  // The student's courses plus any course that already has a note.
  const courseIds = useMemo(() => {
    const ids = new Set(
      local.data && local.own
        ? studentCourseIds(local.data, local.own, localIsoDate(new Date()))
        : [],
    );
    for (const r of notesList(rows)) if (r.course_id) ids.add(r.course_id);
    return [...ids].sort((a, b) =>
      n.courseCode(a).localeCompare(n.courseCode(b), undefined, { numeric: true }),
    );
  }, [local.data, local.own, rows, n]);
  const shown = notesList(rows, filter);

  return (
    <ScrollView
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
        <Text variant="heading" header style={{ flex: 1 }}>
          {tr("nt.title")}
        </Text>
        {userId ? (
          <IconButton
            icon="plus"
            label={tr("nt.new")}
            onPress={() =>
              router.push({ pathname: "/notes/[id]", params: { id: "new", course: filter ?? "" } })
            }
          />
        ) : null}
      </View>

      {!userId ? (
        <Card>
          <Text color="textMuted">{tr("nt.guest")}</Text>
        </Card>
      ) : (
        <>
          <Text color="textMuted">{tr("nt.subtitle")}</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            <ChoiceChip
              label={tr("nt.all")}
              selected={filter === undefined}
              onPress={() => setFilter(undefined)}
            />
            {courseIds.map((id) => (
              <ChoiceChip
                key={id}
                label={n.courseCode(id)}
                selected={filter === id}
                onPress={() => setFilter(id)}
              />
            ))}
            <ChoiceChip
              label={tr("nt.general")}
              selected={filter === ""}
              onPress={() => setFilter("")}
            />
          </ScrollView>

          {shown.length ? (
            <View style={{ gap: 12 }}>
              {shown.map((note) => (
                <Pressable
                  key={note.id}
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: "/notes/[id]", params: { id: note.id } })}
                  style={({ pressed }) => ({
                    gap: 4,
                    padding: 16,
                    borderRadius: theme.radius.card,
                    backgroundColor: pressed ? theme.color.surfaceRaised : theme.color.surface,
                  })}
                >
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {noteHeading(note)}
                  </Text>
                  {note.title && note.body.trim() ? (
                    <Text variant="small" color="textMuted" numberOfLines={2}>
                      {note.body.trim()}
                    </Text>
                  ) : null}
                  <Text variant="caption" color="textMuted">
                    {[
                      note.course_id ? n.courseCode(note.course_id) : tr("nt.general"),
                      shortDate(note.updated_at.slice(0, 10), locale),
                    ].join(" · ")}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : (
            <Card>
              <Text color="textMuted">{tr("nt.none")}</Text>
            </Card>
          )}

          <Button
            label={tr("nt.new")}
            variant="secondary"
            onPress={() =>
              router.push({ pathname: "/notes/[id]", params: { id: "new", course: filter ?? "" } })
            }
          />
        </>
      )}
    </ScrollView>
  );
}
