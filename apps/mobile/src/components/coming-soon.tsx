import type { ReactNode } from "react";
import { ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { t, type MessageKey } from "@nfe/core";
import { Text, useTheme, useUi } from "@nfe/ui/native";

/** Tab whose screen arrives in a later branch (see docs/ROADMAP.md). */
export function ComingSoon({ title, children }: { title: MessageKey; children?: ReactNode }) {
  const theme = useTheme();
  const { locale } = useUi();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ backgroundColor: theme.color.bg }}
      contentContainerStyle={{
        gap: 16,
        padding: theme.layout.screenPadding,
        paddingTop: insets.top + 16,
      }}
    >
      <Text variant="display" header>
        {t(locale, title)}
      </Text>
      <Text color="textMuted">{t(locale, "tab.soon")}</Text>
      {children}
    </ScrollView>
  );
}
