import { Pressable, View } from "react-native";
import type { IconName } from "../icon-names";
import { toneColors, type Tone } from "../theme";
import { Icon } from "./icon";
import { Text } from "./text";
import { useTheme } from "./ui-provider";

export interface SettingsRowProps {
  title: string;
  subtitle?: string;
  onPress?: () => void;
  last?: boolean;
  /** Leading icon in a tinted square. */
  icon?: IconName;
  tone?: Tone;
}

export function SettingsRow({
  title,
  subtitle,
  onPress,
  last,
  icon,
  tone = "accent",
}: SettingsRowProps) {
  const t = useTheme();
  const c = toneColors(t.name, tone);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 52,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingHorizontal: 14,
        paddingVertical: 10,
        backgroundColor: pressed ? t.color.surfaceRaised : "transparent",
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: t.color.border,
      })}
    >
      {icon ? (
        <View
          style={{
            width: 32,
            height: 32,
            borderRadius: 10,
            backgroundColor: c.bg,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name={icon} size={17} color={c.fg} />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{title}</Text>
        {subtitle ? (
          <Text variant="small" color="textMuted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Icon name="chevronRight" size={18} color={t.color.textMuted} />
    </Pressable>
  );
}
