import { Modal, Pressable, ScrollView, View } from "react-native";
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
import { Button, Text, useTheme } from "@nfe/ui/native";
import { openRelease } from "./open-release";

/**
 * N-15 "Version 1.4 is available" (UPD-2): dismissible sheet with the notes
 * and Download (pilot APK, with the "Install unknown apps" note) or Update
 * (store page).
 */
export function UpdateSheet(p: {
  release: ReleaseRow | null;
  locale: Locale;
  onClose: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const tr = (key: MessageKey) => t(p.locale, key);
  const r = p.release;
  const notes = r ? releaseNotes(r, p.locale) : null;
  const apk = r ? isApkDownload(r) : false;
  return (
    <Modal visible={r !== null} transparent animationType="slide" onRequestClose={p.onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr("upd.later")}
        onPress={p.onClose}
        style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)" }}
      />
      {r ? (
        <View
          style={{
            gap: 16,
            maxHeight: "80%",
            padding: theme.layout.screenPadding,
            paddingBottom: insets.bottom + 20,
            backgroundColor: theme.color.bg,
            borderTopLeftRadius: theme.radius.sheet,
            borderTopRightRadius: theme.radius.sheet,
          }}
        >
          <View style={{ gap: 4 }}>
            <Text variant="heading" header>
              {fill(tr("upd.available"), { v: localDigits(r.version_name, p.locale) })}
            </Text>
            <Text variant="small" color="textMuted">
              {tr("upd.availableBody")}
            </Text>
          </View>
          {notes ? (
            <ScrollView style={{ flexGrow: 0 }}>
              <View style={{ gap: 4 }}>
                <Text variant="smallStrong">{tr("upd.whatsNew")}</Text>
                <Text variant="small">{notes}</Text>
              </View>
            </ScrollView>
          ) : null}
          {apk ? (
            <Text variant="caption" color="textMuted">
              {tr("upd.apkHelp")}
            </Text>
          ) : null}
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Button label={tr("upd.later")} variant="secondary" flex onPress={p.onClose} />
            <Button
              label={tr(apk ? "upd.download" : "upd.update")}
              icon={apk ? "download" : undefined}
              flex
              onPress={() => openRelease(r, p.locale)}
            />
          </View>
        </View>
      ) : null}
    </Modal>
  );
}
