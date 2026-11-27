import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  fill,
  isApkDownload,
  localDigits,
  releaseNotes,
  t,
  type Locale,
  type MessageKey,
  type ReleaseRow,
} from "@nfe/core";
import { Button, Card, Logo, Text, useTheme } from "@nfe/ui/native";
import { openRelease } from "./open-release";

/**
 * N-15 blocking update (UPD-2): this build is below the newest release's
 * minimum. Covers the whole app with the same Download / Update button;
 * offline, the saved routine can still be opened (`onOpenSaved`).
 */
export function BlockingUpdate(p: {
  release: ReleaseRow;
  locale: Locale;
  online: boolean;
  onOpenSaved: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const tr = (key: MessageKey) => t(p.locale, key);
  const notes = releaseNotes(p.release, p.locale);
  const apk = isApkDownload(p.release);
  return (
    <View
      style={[StyleSheet.absoluteFill, { backgroundColor: theme.color.bg, zIndex: 100 }]}
      accessibilityViewIsModal
    >
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          gap: 20,
          padding: theme.layout.screenPadding,
          paddingTop: insets.top + 24,
          paddingBottom: insets.bottom + 24,
        }}
      >
        <View style={{ alignItems: "center", gap: 16 }}>
          <Logo size={56} />
          <Text variant="title" header style={{ textAlign: "center" }}>
            {tr("upd.required")}
          </Text>
          <Text variant="body" color="textMuted" style={{ textAlign: "center" }}>
            {fill(tr("upd.requiredBody"), {
              v: localDigits(p.release.version_name, p.locale),
            })}
          </Text>
        </View>
        {notes ? (
          <Card>
            <View style={{ gap: 4 }}>
              <Text variant="smallStrong">{tr("upd.whatsNew")}</Text>
              <Text variant="small">{notes}</Text>
            </View>
          </Card>
        ) : null}
        <Button
          label={tr(apk ? "upd.download" : "upd.update")}
          icon={apk ? "download" : undefined}
          onPress={() => openRelease(p.release, p.locale)}
        />
        {apk ? (
          <Text variant="caption" color="textMuted" style={{ textAlign: "center" }}>
            {tr("upd.apkHelp")}
          </Text>
        ) : null}
        {p.online ? null : (
          <View style={{ gap: 8 }}>
            <Text variant="small" color="textMuted" style={{ textAlign: "center" }}>
              {tr("upd.offline")}
            </Text>
            <Button label={tr("upd.openSaved")} variant="secondary" onPress={p.onOpenSaved} />
          </View>
        )}
      </ScrollView>
    </View>
  );
}
