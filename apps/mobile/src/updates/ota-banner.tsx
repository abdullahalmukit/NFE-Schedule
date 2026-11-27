import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { t, type Locale } from "@nfe/core";
import { Button, Icon, Text, useTheme } from "@nfe/ui/native";

/** UPD-1 "Update ready — Restart": a small card over the top of the screen. */
export function OtaBanner(p: { locale: Locale; onRestart: () => void; onClose: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        top: insets.top + 8,
        left: theme.layout.screenPadding,
        right: theme.layout.screenPadding,
        zIndex: 50,
      }}
    >
      <View
        accessibilityRole="alert"
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          padding: 12,
          borderRadius: theme.radius.card,
          borderWidth: 1,
          borderColor: theme.color.border,
          backgroundColor: theme.color.surface,
        }}
      >
        <Icon name="refresh" color={theme.color.accent} />
        <Text variant="smallStrong" style={{ flex: 1 }}>
          {t(p.locale, "upd.ready")}
        </Text>
        <Button
          label={t(p.locale, "upd.notNow")}
          variant="secondary"
          size="medium"
          onPress={p.onClose}
        />
        <Button label={t(p.locale, "upd.restart")} size="medium" onPress={p.onRestart} />
      </View>
    </View>
  );
}
