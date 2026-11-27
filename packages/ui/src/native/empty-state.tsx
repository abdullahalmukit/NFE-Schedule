import { View } from "react-native";
import type { IconName } from "../icon-names";
import { gradientStops, type GradientName } from "../theme";
import { GradientView } from "./gradient-view";
import { Icon } from "./icon";
import { Text } from "./text";
import { useTheme } from "./ui-provider";

export interface EmptyStateProps {
  icon: IconName;
  title: string;
  body?: string;
  gradient?: GradientName;
}

/** Friendly empty message (no classes today, nothing here yet) with a gradient badge. */
export function EmptyState({ icon, title, body, gradient = "berry" }: EmptyStateProps) {
  const t = useTheme();
  return (
    <View
      style={{
        alignItems: "center",
        gap: 10,
        paddingVertical: 24,
        paddingHorizontal: 16,
        borderRadius: t.radius.card,
        backgroundColor: t.color.surface,
      }}
    >
      <GradientView
        colors={gradientStops(gradient)}
        style={{
          width: 56,
          height: 56,
          borderRadius: 28,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={icon} size={26} color="#FFFFFF" />
      </GradientView>
      <Text variant="heading" style={{ textAlign: "center" }}>
        {title}
      </Text>
      {body ? (
        <Text variant="small" color="textMuted" style={{ textAlign: "center" }}>
          {body}
        </Text>
      ) : null}
    </View>
  );
}
