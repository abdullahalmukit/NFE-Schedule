import { Redirect, router } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { classParts, profileForm, t, type MessageKey } from "@nfe/core";
import { gradientStops, ON_GRADIENT } from "@nfe/ui";
import {
  Avatar,
  Button,
  Card,
  GradientView,
  IconButton,
  InfoBanner,
  SectionHeader,
  Text,
  TextField,
  useTheme,
} from "@nfe/ui/native";
import { useAuth } from "../src/auth/auth-provider";
import { FacultyContactForm } from "../src/faculty/contact-form";
import { supabase } from "../src/lib/supabase";
import { useRoutineData } from "../src/routine/use-routine-data";
import { useSettings } from "../src/settings/use-settings";
import { useSync } from "../src/sync/sync-provider";

const WHITE = ON_GRADIENT;

function InfoRow({ label, value, last }: { label: string; value: string; last?: boolean }) {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        gap: 12,
        paddingVertical: 10,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: theme.color.border,
      }}
    >
      <Text color="textMuted">{label}</Text>
      <Text variant="bodyStrong" style={{ flexShrink: 1, textAlign: "right" }}>
        {value}
      </Text>
    </View>
  );
}

/**
 * Menu → View profile: photo (from Google), name (editable, online only),
 * email, department and class; students change batch / section through the
 * usual choose-class flow; a teacher also edits their contact details and
 * consultation hours (FAC-3, online only).
 */
export default function ProfileScreen() {
  const auth = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sync = useSync();
  const local = useRoutineData();
  const setting = useSettings();
  const locale = auth.locale;
  const tr = (key: MessageKey) => t(locale, key);
  const [name, setName] = useState(auth.profile?.full_name ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  if (auth.stage !== "ready" || !auth.session) return <Redirect href="/" />;
  const userId = auth.session.user.id;
  const profile = auth.profile;
  const department = setting("department");
  const parts = classParts(local.names, local.own);
  const student = profile?.account_type === "student";

  async function save() {
    const parsed = profileForm.safeParse({ full_name: name });
    if (!parsed.success) {
      setError(tr((parsed.error.issues[0]?.message ?? "prof.err.name") as MessageKey));
      return;
    }
    setSaving(true);
    setError("");
    setSaved(false);
    const { error: e } = await supabase
      .from("profiles")
      .update({ full_name: parsed.data.full_name })
      .eq("id", userId);
    setSaving(false);
    if (e) {
      setError(tr("prof.err.save"));
      return;
    }
    setSaved(true);
    await auth.refreshProfile();
  }

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: theme.color.bg }}
      contentContainerStyle={{
        gap: 16,
        padding: 16,
        paddingTop: insets.top + 16,
        paddingBottom: insets.bottom + 24,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <IconButton icon="back" label={tr("rt.back")} onPress={() => router.back()} />
        <Text variant="heading" header>
          {tr("prof.view")}
        </Text>
      </View>

      <GradientView
        colors={gradientStops("hero")}
        style={{
          borderRadius: theme.radius.card,
          alignItems: "center",
          gap: 6,
          paddingVertical: 20,
          paddingHorizontal: 16,
        }}
      >
        <View style={{ borderRadius: 44, borderWidth: 2, borderColor: "rgba(255,255,255,0.7)" }}>
          <Avatar
            size={80}
            imageUrl={profile?.avatar_url ?? undefined}
            label={profile?.full_name ?? ""}
          />
        </View>
        <Text variant="title" rawColor={WHITE} style={{ textAlign: "center" }}>
          {profile?.full_name || profile?.email}
        </Text>
        <Text variant="small" rawColor={WHITE} style={{ opacity: 0.9 }}>
          {profile?.email}
        </Text>
        <Text variant="small" rawColor={WHITE} style={{ opacity: 0.8, textAlign: "center" }}>
          {tr("prof.photoHint")}
        </Text>
      </GradientView>

      <View style={{ gap: 10 }}>
        <SectionHeader title={tr("prof.personal")} />
        <Card>
          <View style={{ gap: 10 }}>
            {!sync.online ? (
              <InfoBanner icon="alert" tone="warning" title={tr("prof.offline")} />
            ) : null}
            <Text variant="smallStrong" color="textMuted">
              {tr("prof.name")}
            </Text>
            <TextField value={name} onChangeText={setName} label={tr("prof.name")} maxLength={80} />
            {error ? (
              <Text variant="small" color="danger">
                {error}
              </Text>
            ) : null}
            {saved ? (
              <Text variant="small" color="accent">
                {tr("prof.saved")}
              </Text>
            ) : null}
            <Button
              label={tr("prof.save")}
              size="medium"
              disabled={saving || !sync.online || name.trim() === (profile?.full_name ?? "")}
              onPress={() => void save()}
            />
          </View>
        </Card>
      </View>

      <View style={{ gap: 10 }}>
        <SectionHeader title={tr("prof.class")} />
        <Card>
          <InfoRow
            label={tr("prof.department")}
            value={locale === "bn" ? department.name_bn : department.name_en}
            last={!parts}
          />
          {parts ? (
            <>
              <InfoRow label={tr("prof.batch")} value={parts.batch || "—"} />
              <InfoRow label={tr("prof.section")} value={parts.section || "—"} last={!parts.lab} />
              {parts.lab ? <InfoRow label={tr("prof.lab")} value={parts.lab} last /> : null}
            </>
          ) : (
            <InfoRow label={tr("prof.class")} value={tr("prof.classNone")} last />
          )}
        </Card>
        {student ? (
          <Button
            label={tr("prof.changeClass")}
            variant="secondary"
            size="medium"
            onPress={() => router.push("/choose-class?change=1")}
          />
        ) : null}
      </View>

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
