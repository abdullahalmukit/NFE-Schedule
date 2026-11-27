import { gradientStops, type GradientName } from "../theme";
import { GradientView } from "./gradient-view";
import { Text } from "./text";
import { useTheme } from "./ui-provider";

export interface DateTileProps {
  /** "MON" */
  month: string;
  /** "16" */
  day: string;
  /** Colourful tile (white text) instead of the neutral one. */
  gradient?: GradientName;
}

export function DateTile({ month, day, gradient }: DateTileProps) {
  const t = useTheme();
  const white = gradient ? "#FFFFFF" : undefined;
  return (
    <GradientView
      colors={gradient ? gradientStops(gradient) : [t.color.surfaceRaised, t.color.surfaceRaised]}
      style={{
        width: 50,
        height: 56,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text
        variant="caption"
        color="textMuted"
        rawColor={white}
        style={{ opacity: white ? 0.9 : 1 }}
      >
        {month}
      </Text>
      <Text variant="title" rawColor={white} style={{ lineHeight: 24 }}>
        {day}
      </Text>
    </GradientView>
  );
}
