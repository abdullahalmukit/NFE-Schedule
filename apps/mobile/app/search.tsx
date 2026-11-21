import { router } from "expo-router";
import { useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fill, searchRoutine, t, type MessageKey, type SearchItem } from "@nfe/core";
import { IconButton, SettingsGroup, SettingsRow, Text, TextField, useTheme } from "@nfe/ui/native";
import { useAuth } from "../src/auth/auth-provider";
import { useRoutineData } from "../src/routine/use-routine-data";

/**
 * N-4 search (RT-5): one field, results grouped Teachers, Courses, Rooms,
 * Sections, from local data. A section opens its routine, a teacher or
 * course its screen, a room its week list (until empty-rooms).
 */
export default function SearchScreen() {
  const auth = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const local = useRoutineData();
  const [q, setQ] = useState("");
  const tr = (key: MessageKey) => t(auth.locale, key);

  const groups = useMemo(() => searchRoutine(q, local.searchItems), [q, local.searchItems]);

  const open = (it: SearchItem) => {
    if (it.kind === "section") {
      router.navigate({ pathname: "/routine", params: { section: it.id, lab: "" } });
    } else if (it.kind === "teacher") {
      router.push(`/teacher/${it.id}`);
    } else if (it.kind === "course") {
      router.push(`/course/${it.id}`);
    } else {
      router.push(`/week/room/${it.id}`);
    }
  };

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
          {tr("search.title")}
        </Text>
      </View>

      <TextField
        value={q}
        onChangeText={setQ}
        label={tr("search.title")}
        placeholder={tr("search.placeholder")}
        icon="search"
      />

      {!q.trim() ? (
        <Text variant="small" color="textMuted">
          {tr("search.hint")}
        </Text>
      ) : groups.length === 0 ? (
        <Text color="textMuted">{fill(tr("search.empty"), { q: q.trim() })}</Text>
      ) : (
        groups.map((g) => (
          <SettingsGroup key={g.kind} title={tr(`search.group.${g.kind}`).toUpperCase()}>
            {g.items.map((it, i) => (
              <SettingsRow
                key={it.id}
                title={it.label}
                subtitle={
                  it.kind === "room" && it.detail
                    ? tr(`room.type.${it.detail}` as MessageKey)
                    : it.detail || undefined
                }
                onPress={() => open(it)}
                last={i === g.items.length - 1}
              />
            ))}
          </SettingsGroup>
        ))
      )}
    </ScrollView>
  );
}
