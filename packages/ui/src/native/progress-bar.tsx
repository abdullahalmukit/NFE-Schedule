import { View } from "react-native";

export interface ProgressBarProps {
  /** 0 … 1 */
  value: number;
  color: string;
  track: string;
  height?: number;
  accessibilityLabel?: string;
}

/** Thin rounded progress bar (a running class: time passed of its length). */
export function ProgressBar({
  value,
  color,
  track,
  height = 6,
  accessibilityLabel,
}: ProgressBarProps) {
  const pct = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0)) * 100;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}
      style={{ height, borderRadius: height, backgroundColor: track, overflow: "hidden" }}
    >
      <View style={{ width: `${pct}%`, height, borderRadius: height, backgroundColor: color }} />
    </View>
  );
}
