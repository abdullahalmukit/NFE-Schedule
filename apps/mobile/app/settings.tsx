import { Link, router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  fill,
  formatSize,
  localDigits,
  SYNC_TABLES,
  t,
  type Locale,
  type MessageKey,
} from "@nfe/core";
import type { ThemePreference } from "@nfe/ui";
import {
  Button,
  Card,
  ChoiceChip,
  IconButton,
  SettingsGroup,
  SettingsRow,
  Text,
  useTheme,
} from "@nfe/ui/native";
import { useAuth } from "../src/auth/auth-provider";
import { useThemePref } from "../src/lib/theme-pref";
import { CalendarExportCard } from "../src/reminders/calendar-export-card";
import { ReminderPicker } from "../src/reminders/reminder-picker";
import { localDataBytes, resetData } from "../src/sync/db";
import { emitChange } from "../src/sync/events";
import { FreshnessLabel } from "../src/sync/freshness-label";
import { useSync } from "../src/sync/sync-provider";
import { useAppUpdates } from "../src/updates/updates-provider";

const THEMES: ThemePreference[] = ["system", "dark", "light"];
const LOCALES: Locale[] = ["en", "bn"];

/**
 * N-14 Settings (ME-7, ME-8): theme, language, class reminders (NT-4),
 * calendar export (ME-4), offline data (size and "Re-download"), version
 * with "Check for updates" (UPD-1, UPD-2), account.
 */
export default function SettingsScreen() {
  const auth = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sync = useSync();
  const pref = useThemePref();
  const updates = useAppUpdates();
  const locale = auth.locale;
  const tr = (key: MessageKey) => t(locale, key);
  const [bytes, setBytes] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const measure = useCallback(() => void localDataBytes().then(setBytes), []);
  useEffect(measure, [measure, sync.syncing]);

  const pickLocale = async (l: Locale) => {
    if (l === locale) return;
    try {
      await auth.changeLocale(l);
    } catch {
      Alert.alert(tr("st.language"), tr("st.langError"));
    }
  };

  const redownload = () =>
    Alert.alert(tr("st.redownload"), tr("st.redownloadBody"), [
      { text: tr("ex.cancel"), style: "cancel" },
      {
        text: tr("st.redownload"),
        onPress: () =>
          void (async () => {
            setBusy(true);
            try {
              await resetData();
              emitChange([...SYNC_TABLES]);
              await sync.refresh();
            } finally {
              setBusy(false);
              measure();
            }
          })(),
      },
    ]);

  const { versionName, code } = updates.build;
  const version = code ? `${versionName} (${code})` : versionName;

  return (
    <ScrollView
      style={{ backgroundColor: theme.color.bg }}
      contentContainerStyle={{
        gap: 24,
        padding: theme.layout.screenPadding,
        paddingTop: insets.top + 16,
        paddingBottom: insets.bottom + 24,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <IconButton icon="back" label={tr("rt.back")} onPress={() => router.back()} />
        <Text variant="heading" header>
          {tr("st.title")}
        </Text>
      </View>

      <View style={{ gap: 8 }}>
        <Text variant="caption" color="textMuted" header>
          {tr("st.theme").toUpperCase()}
        </Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {THEMES.map((p) => (
            <ChoiceChip
              key={p}
              wide
              label={tr(`st.theme.${p}` as MessageKey)}
              selected={pref.preference === p}
              onPress={() => pref.setPreference(p)}
            />
          ))}
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <Text variant="caption" color="textMuted" header>
          {tr("st.language").toUpperCase()}
        </Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {LOCALES.map((l) => (
            <ChoiceChip
              key={l}
              wide
              label={tr(`st.lang.${l}` as MessageKey)}
              selected={locale === l}
              onPress={() => void pickLocale(l)}
            />
          ))}
        </View>
      </View>

      <ReminderPicker
        locale={locale}
        hasClass={
          auth.stage === "ready" &&
          Boolean(
            auth.profile?.section_id ||
            (auth.profile?.account_type === "faculty" && auth.profile.faculty_id),
          )
        }
      />

      <CalendarExportCard locale={locale} />

      <View style={{ gap: 8 }}>
        <Text variant="caption" color="textMuted" header>
          {tr("st.data").toUpperCase()}
        </Text>
        <Card>
          <View style={{ gap: 12 }}>
            <View style={{ gap: 2 }}>
              <Text variant="bodyStrong">
                {bytes === null
                  ? "…"
                  : fill(tr("st.dataSize"), { size: formatSize(bytes, locale) })}
              </Text>
              <FreshnessLabel />
            </View>
            <Button
              label={busy ? tr("st.redownloading") : tr("st.redownload")}
              variant="secondary"
              disabled={busy || !sync.online}
              onPress={redownload}
            />
          </View>
        </Card>
      </View>

      <SettingsGroup title={tr("st.about").toUpperCase()}>
        <SettingsRow
          title={fill(tr("st.version"), { v: localDigits(version, locale) })}
          subtitle={updates.checking ? tr("upd.checking") : tr("st.updates")}
          onPress={() => void updates.checkNow()}
          last
        />
      </SettingsGroup>

      <View style={{ gap: 12 }}>
        <Text variant="caption" color="textMuted" header>
          {tr("st.account").toUpperCase()}
        </Text>
        {auth.stage === "guest" ? (
          <Button label={tr("home.signIn")} onPress={() => void auth.leaveGuest()} />
        ) : (
          <>
            <Text variant="small" color="textMuted">
              {fill(tr("home.signedInAs"), { email: auth.profile?.email ?? "" })}
            </Text>
            <Button
              label={tr("auth.signOut")}
              variant="secondary"
              onPress={() => void auth.signOut()}
            />
          </>
        )}
      </View>

      {__DEV__ ? (
        <Link href="/dev/ui" style={{ alignSelf: "center", padding: 12 }}>
          {/* Developer-only entry to the component gallery. */}
          <Text variant="smallStrong" color="accent">
            /dev/ui
          </Text>
        </Link>
      ) : null}
    </ScrollView>
  );
}
