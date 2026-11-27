import { Pressable, View } from "react-native";
import type { IconName } from "../icon-names";
import { gradientStops } from "../theme";
import { GradientView } from "./gradient-view";
import { Icon } from "./icon";
import { Text } from "./text";
import { useTheme } from "./ui-provider";

export interface NextClassCardProps {
  /** "NEXT CLASS · TOMORROW" */
  caption: string;
  title: string;
  /** "0531-1103 · Theory" */
  subtitle: string;
  /** "08:20 – 09:50" */
  time: string;
  initial: string;
  room: string;
  onPress?: () => void;
}

const WHITE = "#FFFFFF";

/** Home hero card on the vibrant gradient (white text passes AA on every stop). */
export function NextClassCard({
  caption,
  title,
  subtitle,
  time,
  initial,
  room,
  onPress,
}: NextClassCardProps) {
  const t = useTheme();
  const facts: { icon: IconName; value: string }[] = [
    { icon: "clock", value: time },
    { icon: "user", value: initial },
    { icon: "pin", value: room },
  ];
  return (
    <Pressable accessibilityRole="button" onPress={onPress}>
      {({ pressed }) => (
        <GradientView
          colors={gradientStops("hero")}
          style={{ borderRadius: t.radius.card, padding: 16, opacity: pressed ? 0.92 : 1 }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Icon name="sparkles" size={14} color={WHITE} />
            <Text variant="caption" rawColor={WHITE} style={{ opacity: 0.9 }}>
              {caption}
            </Text>
          </View>
          <Text variant="title" rawColor={WHITE} style={{ marginTop: 6 }} numberOfLines={2}>
            {title}
          </Text>
          <Text variant="small" rawColor={WHITE} style={{ opacity: 0.85 }}>
            {subtitle}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
            {facts
              .filter((f) => f.value)
              .map((f) => (
                <View
                  key={f.icon}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 5,
                    borderRadius: 999,
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    backgroundColor: "rgba(255,255,255,0.18)",
                  }}
                >
                  <Icon name={f.icon} size={13} color={WHITE} />
                  <Text variant="smallStrong" rawColor={WHITE}>
                    {f.value}
                  </Text>
                </View>
              ))}
          </View>
        </GradientView>
      )}
    </Pressable>
  );
}
