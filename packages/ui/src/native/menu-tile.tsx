import { Pressable } from "react-native";
import type { IconName } from "../icon-names";
import { gradientStops, TONE_GRADIENT, toneColors, type Tone } from "../theme";
import { GradientView } from "./gradient-view";
import { Icon } from "./icon";
import { Text } from "./text";
import { useTheme } from "./ui-provider";

export interface MenuTileProps {
  icon: IconName;
  label: string;
  /** Colour of the tile: a soft tint with a gradient icon square. */
  tone: Tone;
  onPress?: () => void;
}

export function MenuTile({ icon, label, tone, onPress }: MenuTileProps) {
  const t = useTheme();
  const c = toneColors(t.name, tone);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: 88,
        padding: 12,
        gap: 12,
        justifyContent: "space-between",
        borderRadius: t.radius.card,
        backgroundColor: c.bg,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <GradientView
        colors={gradientStops(TONE_GRADIENT[tone])}
        style={{
          width: 36,
          height: 36,
          borderRadius: 11,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={icon} size={18} color="#FFFFFF" />
      </GradientView>
      <Text variant="smallStrong" numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}
