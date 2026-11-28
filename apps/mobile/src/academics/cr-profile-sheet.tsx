import { Linking, Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  contactLinks,
  emailLink,
  fill,
  t,
  type Locale,
  type MessageKey,
  type SectionCrRow,
} from "@nfe/core";
import { Avatar, Button, Text, useTheme } from "@nfe/ui/native";

/**
 * CR list (N-19): a CR's profile as a pop-up: photo, name, section, and Call /
 * SMS / WhatsApp and Email from their CR application. Contact details come
 * only to signed-in members (the server leaves them empty for guests).
 */
export function CrProfileSheet(p: {
  cr: SectionCrRow | null;
  sectionLabel: string;
  signedIn: boolean;
  locale: Locale;
  onClose: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const tr = (key: MessageKey) => t(p.locale, key);
  const cr = p.cr;
  const links = contactLinks(cr?.phone);
  const mail = emailLink(cr?.email);
  return (
    <Modal visible={Boolean(cr)} transparent animationType="slide" onRequestClose={p.onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr("cs.close")}
        onPress={p.onClose}
        style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)" }}
      />
      {cr ? (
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
          <View style={{ alignItems: "center", gap: 8 }}>
            <Avatar size={88} imageUrl={cr.avatar_url ?? undefined} label={cr.full_name ?? ""} />
            <Text variant="heading" style={{ textAlign: "center" }}>
              {cr.full_name || "—"}
            </Text>
            <Text color="accent" variant="smallStrong">
              {fill(tr("crl.role"), { s: p.sectionLabel })}
            </Text>
          </View>

          {!p.signedIn ? (
            <Text color="textMuted" style={{ textAlign: "center" }}>
              {tr("crl.noContact")}
            </Text>
          ) : (
            <>
              {links ? (
                <View style={{ gap: 8 }}>
                  <Text variant="smallStrong" color="textMuted">
                    {cr.phone}
                  </Text>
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
                </View>
              ) : (
                <Text variant="small" color="textMuted">
                  {tr("ac.noPhone")}
                </Text>
              )}
              {mail ? (
                <View style={{ gap: 8 }}>
                  <Text variant="smallStrong" color="textMuted">
                    {cr.email}
                  </Text>
                  <Button
                    label={tr("crl.email")}
                    icon="mail"
                    variant="secondary"
                    size="medium"
                    onPress={() => void Linking.openURL(mail)}
                  />
                </View>
              ) : null}
            </>
          )}
        </View>
      ) : null}
    </Modal>
  );
}
