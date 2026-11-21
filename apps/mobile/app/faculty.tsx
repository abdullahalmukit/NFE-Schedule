import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { directoryList, fill, localDigits, t, type DirectoryRow, type MessageKey } from "@nfe/core";
import { Avatar, Card, IconButton, Pill, Text, TextField, useTheme } from "@nfe/ui/native";
import { useAuth } from "../src/auth/auth-provider";
import { facultyPhotoUrl, str, useRoutineData, type Row } from "../src/routine/use-routine-data";

type Teacher = DirectoryRow & { row: Row };

/**
 * Faculty directory (FAC-2): every teacher saved on the phone, searchable by
 * initial, name, designation or department. Tap → Teacher (screen 4).
 */
export default function FacultyDirectoryScreen() {
  const auth = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const local = useRoutineData();
  const [q, setQ] = useState("");
  const locale = auth.locale;
  const tr = (key: MessageKey) => t(locale, key);

  const people = useMemo<Teacher[]>(
    () =>
      local.faculty.map((r) => ({
        id: str(r.id),
        initial: str(r.initial),
        full_name: str(r.full_name) || null,
        designation: str(r.designation) || null,
        department: str(r.department) || null,
        is_guest: r.is_guest === true,
        status: str(r.status),
        row: r,
      })),
    [local.faculty],
  );
  const list = useMemo(() => directoryList(people, q), [people, q]);

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: theme.color.bg }}
      contentContainerStyle={{
        gap: 16,
        padding: theme.layout.screenPadding,
        paddingTop: insets.top + 16,
        paddingBottom: insets.bottom + 24,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <IconButton icon="back" label={tr("rt.back")} onPress={() => router.back()} />
        <Text variant="heading" header style={{ flex: 1 }}>
          {tr("dir.title")}
        </Text>
        <Text variant="small" color="textMuted">
          {fill(tr("dir.count"), { n: localDigits(list.length, locale) })}
        </Text>
      </View>

      <TextField
        value={q}
        onChangeText={setQ}
        label={tr("dir.search")}
        placeholder={tr("dir.search")}
        icon="search"
      />

      {!local.loaded ? null : people.length === 0 ? (
        <Card>
          <Text color="textMuted">{tr("dir.none")}</Text>
        </Card>
      ) : list.length === 0 ? (
        <Text color="textMuted">{fill(tr("dir.empty"), { q: q.trim() })}</Text>
      ) : (
        <Card padding="md">
          {list.map((p, i) => (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              onPress={() => router.push(`/teacher/${p.id}`)}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                paddingVertical: 12,
                borderTopWidth: i ? 1 : 0,
                borderTopColor: theme.color.border,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <Avatar initial={p.initial} imageUrl={facultyPhotoUrl(p.row)} size={44} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {p.full_name || p.initial}
                </Text>
                <Text variant="small" color="textMuted" numberOfLines={1}>
                  {[
                    p.initial,
                    p.designation,
                    p.is_guest ? local.names.department(p.department) : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
              </View>
              {p.is_guest ? <Pill label={tr("dir.guest")} size="sm" /> : null}
            </Pressable>
          ))}
        </Card>
      )}
    </ScrollView>
  );
}
