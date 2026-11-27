import { Pressable } from "react-native";
import type { IconName } from "../icon-names";
import { Icon } from "./icon";
import { Text } from "./text";

export interface ClassChipProps {
  icon: IconName;
  label: string;
  accessibilityLabel?: string;
  color: string;
  /** Chip background (depends on the card colour). */
  background?: string;
  onPress?: () => void;
}

/** Teacher / room chip inside a class card (tappable, RT-11). */
export function ClassChip({
  icon,
  label,
  accessibilityLabel,
  color,
  background = "rgba(0,0,0,0.18)",
  onPress,
}: ClassChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        height: 28,
        minWidth: 44,
        paddingHorizontal: 10,
        borderRadius: 999,
        backgroundColor: background,
      }}
      hitSlop={6}
    >
      <Icon name={icon} color={color} size={13} />
      <Text variant="smallStrong" rawColor={color} style={{ fontSize: 12, lineHeight: 16 }}>
        {label}
      </Text>
    </Pressable>
  );
}
