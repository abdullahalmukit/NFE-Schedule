import { Linking, Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { contactLinks, t, type Locale, type MessageKey, type SectionCrRow } from "@nfe/core";
import { Button, Text, useTheme } from "@nfe/ui/native";

/**
 * AC-3 "Contact": each CR of the section with Call, SMS and WhatsApp, using the
 * phone they gave when applying (shown only to their section's members).
 */
export function CrContactSheet(p: {
  crs: SectionCrRow[];
  visible: boolean;
  locale: Locale;
  onClose: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const tr = (key: MessageKey) => t(p.locale, key);
  return (
    <Modal visible={p.visible} transparent animationType="slide" onRequestClose={p.onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr("cs.close")}
        onPress={p.onClose}
        style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)" }}
      />
      <View
        style={{
          gap: 16,
          padding: theme.layout.screenPadding,
          paddingBottom: insets.bottom + 20,
          backgroundColor: theme.color.bg,
          borderTopLeftRadius: theme.radius.sheet,
          borderTopRightRadius: theme.radius.sheet,
        }}
      >
        <Text variant="heading">{tr("ac.contact")}</Text>
        {p.crs.map((c) => {
          const links = contactLinks(c.phone);
          return (
            <View key={c.user_id} style={{ gap: 8 }}>
              <Text variant="bodyStrong">{c.full_name || "—"}</Text>
              {links ? (
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <Button
                    label={tr("ac.call")}
                    icon="phone"
                    size="medium"
                    flex
                    onPress={() => void Linking.openURL(links.call)}
                  />
                  <Button
                    label={tr("ac.sms")}
                    variant="secondary"
                    size="medium"
                    flex
                    onPress={() => void Linking.openURL(links.sms)}
                  />
                  <Button
                    label={tr("ac.whatsapp")}
                    variant="secondary"
                    size="medium"
                    flex
                    onPress={() => void Linking.openURL(links.whatsapp)}
                  />
                </View>
              ) : (
                <Text variant="small" color="textMuted">
                  {tr("ac.noPhone")}
                </Text>
              )}
            </View>
          );
        })}
      </View>
    </Modal>
  );
}
