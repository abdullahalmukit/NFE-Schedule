import { Pressable, View } from "react-native";
import { gradientStops } from "../theme";
import { GradientView } from "./gradient-view";
import { Text } from "./text";

export interface SectionHeaderProps {
  title: string;
  /** Right-aligned link, e.g. "Full week". */
  actionLabel?: string;
  onAction?: () => void;
  /** Right-aligned muted text, e.g. "12 classes". */
  meta?: string;
}

export function SectionHeader({ title, actionLabel, onAction, meta }: SectionHeaderProps) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
        <GradientView
          colors={gradientStops("hero")}
          style={{ width: 4, height: 16, borderRadius: 2 }}
        />
        <Text variant="heading" header numberOfLines={1} style={{ flexShrink: 1 }}>
          {title}
        </Text>
      </View>
      {actionLabel ? (
        <Pressable accessibilityRole="link" onPress={onAction} hitSlop={12}>
          <Text variant="smallStrong" color="accent">
            {actionLabel}
          </Text>
        </Pressable>
      ) : meta ? (
        <Text variant="small" color="textMuted">
          {meta}
        </Text>
      ) : null}
    </View>
  );
}
