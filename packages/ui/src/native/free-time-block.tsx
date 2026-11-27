import { View } from "react-native";
import { Icon } from "./icon";
import { Text } from "./text";
import { useTheme } from "./ui-provider";

export interface FreeTimeBlockProps {
  label: string;
  /** "09:50 – 02:40" */
  range: string;
  /** "4 h 50 min" */
  duration: string;
}

/** Free time between two classes; spans the full width of the day list. */
export function FreeTimeBlock({ label, range, duration }: FreeTimeBlockProps) {
  const t = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        borderWidth: 1,
        borderStyle: "dashed",
        borderColor: t.color.accent,
        backgroundColor: t.color.accentSoft,
        borderRadius: t.radius.card,
        paddingHorizontal: 12,
        paddingVertical: 8,
      }}
    >
      <View
        style={{
          width: 30,
          height: 30,
          borderRadius: 15,
          backgroundColor: t.color.surface,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name="coffee" size={15} color={t.color.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="smallStrong" color="accent">
          {label}
        </Text>
        <Text variant="small" color="textMuted">
          {range}
        </Text>
      </View>
      <View
        style={{
          backgroundColor: t.color.accent,
          borderRadius: 999,
          paddingHorizontal: 10,
          paddingVertical: 3,
        }}
      >
        <Text variant="smallStrong" color="onAccent" style={{ fontSize: 12, lineHeight: 16 }}>
          {duration}
        </Text>
      </View>
    </View>
  );
}
