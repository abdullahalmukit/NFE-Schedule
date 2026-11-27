import { Redirect, router } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { profileForm, t, type MessageKey } from "@nfe/core";
import { Button, IconButton, InfoBanner, Text, TextField, useTheme } from "@nfe/ui/native";
import { useAuth } from "../src/auth/auth-provider";
import { FacultyContactForm } from "../src/faculty/contact-form";
import { supabase } from "../src/lib/supabase";
import { useSync } from "../src/sync/sync-provider";

/**
 * Menu → Edit (screen 7): the user's own name; a teacher also edits their
 * contact details and consultation hours (FAC-3). Online only.
 */
export default function ProfileScreen() {
  const auth = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sync = useSync();
  const tr = (key: MessageKey) => t(auth.locale, key);
  const [name, setName] = useState(auth.profile?.full_name ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  if (auth.stage !== "ready" || !auth.session) return <Redirect href="/" />;
  const userId = auth.session.user.id;

  async function save() {
    const parsed = profileForm.safeParse({ full_name: name });
    if (!parsed.success) {
      setError(tr((parsed.error.issues[0]?.message ?? "prof.err.name") as MessageKey));
      return;
    }
    setSaving(true);
    setError("");
    const { error: e } = await supabase
      .from("profiles")
      .update({ full_name: parsed.data.full_name })
      .eq("id", userId);
    if (e) {
      setSaving(false);
      setError(tr("prof.err.save"));
      return;
    }
    await auth.refreshProfile();
    router.back();
  }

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
          {tr("prof.title")}
        </Text>
      </View>

      {!sync.online ? <InfoBanner icon="alert" tone="warning" title={tr("prof.offline")} /> : null}

      <View style={{ gap: 8 }}>
        <Text variant="smallStrong" color="textMuted">
          {tr("prof.name")}
        </Text>
        <TextField value={name} onChangeText={setName} label={tr("prof.name")} maxLength={80} />
        {error ? (
          <Text variant="small" color="danger">
            {error}
          </Text>
        ) : null}
      </View>

      <Button
        label={tr("prof.save")}
        disabled={saving || !sync.online}
        onPress={() => void save()}
      />

      {auth.profile?.account_type === "faculty" && auth.profile.faculty_id ? (
        <FacultyContactForm
          facultyId={auth.profile.faculty_id}
          locale={auth.locale}
          online={sync.online}
        />
      ) : null}
    </ScrollView>
  );
}
