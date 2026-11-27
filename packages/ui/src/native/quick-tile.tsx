import { Pressable } from "react-native";
import type { IconName } from "../icon-names";
import { gradientStops, TONE_GRADIENT, type Tone } from "../theme";
import { GradientView } from "./gradient-view";
import { Icon } from "./icon";
import { Text } from "./text";

export interface QuickTileProps {
  icon: IconName;
  label: string;
  tone: Tone;
  onPress?: () => void;
}

/** Small quick-access tile: gradient icon over a short label (four in a row). */
export function QuickTile({ icon, label, tone, onPress }: QuickTileProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        alignItems: "center",
        gap: 6,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <GradientView
        colors={gradientStops(TONE_GRADIENT[tone])}
        style={{
          width: 48,
          height: 48,
          borderRadius: 16,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={icon} size={22} color="#FFFFFF" />
      </GradientView>
      <Text
        variant="small"
        numberOfLines={2}
        style={{ textAlign: "center", fontSize: 12, lineHeight: 16 }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
