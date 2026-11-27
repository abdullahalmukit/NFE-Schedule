import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { gradientStops } from "../theme";
import { Avatar } from "./avatar";
import { GradientView } from "./gradient-view";
import { Text } from "./text";
import { useTheme } from "./ui-provider";

export interface ProfileCardProps {
  name: string;
  imageUrl?: string;
  /** Lines under the name, e.g. department, "Batch 61 · Section A". */
  lines: string[];
  actionLabel?: string;
  onAction?: () => void;
  /** Extra content under the card body (guest sign-in). */
  children?: ReactNode;
}

const WHITE = "#FFFFFF";

/** Menu profile card on the hero gradient: photo, name, department, batch and "View profile". */
export function ProfileCard({
  name,
  imageUrl,
  lines,
  actionLabel,
  onAction,
  children,
}: ProfileCardProps) {
  const t = useTheme();
  return (
    <GradientView
      colors={gradientStops("hero")}
      style={{ borderRadius: t.radius.card, padding: 16 }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <View
          style={{
            borderRadius: 34,
            borderWidth: 2,
            borderColor: "rgba(255,255,255,0.7)",
          }}
        >
          <Avatar size={60} imageUrl={imageUrl} label={name} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="heading" rawColor={WHITE} numberOfLines={1} header>
            {name}
          </Text>
          {lines.filter(Boolean).map((l) => (
            <Text
              key={l}
              variant="small"
              rawColor={WHITE}
              style={{ opacity: 0.9 }}
              numberOfLines={1}
            >
              {l}
            </Text>
          ))}
        </View>
      </View>
      {actionLabel ? (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          style={({ pressed }) => ({
            marginTop: 14,
            height: 40,
            borderRadius: 999,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: pressed ? "rgba(255,255,255,0.32)" : "rgba(255,255,255,0.22)",
          })}
        >
          <Text variant="smallStrong" rawColor={WHITE}>
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
      {children}
    </GradientView>
  );
}
