import { useEffect, useRef } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  View,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Card } from "./card";
import { useTheme } from "./ui-provider";

export interface SkeletonProps {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

/** One grey placeholder bar that slowly pulses while data loads (still with "reduce motion"). */
export function Skeleton({ width = "100%", height = 14, radius = 8, style }: SkeletonProps) {
  const t = useTheme();
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled || reduce) return;
      const step = (toValue: number) =>
        Animated.timing(v, {
          toValue,
          duration: 700,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        });
      loop = Animated.loop(Animated.sequence([step(0.45), step(1)]));
      loop.start();
    });
    return () => {
      cancelled = true;
      loop?.stop();
    };
  }, [v]);
  return (
    <Animated.View
      style={[
        { width, height, borderRadius: radius, backgroundColor: t.color.border, opacity: v },
        style,
      ]}
    />
  );
}

export interface SkeletonCardsProps {
  /** Number of placeholder cards. */
  count?: number;
  /** A taller first card (the home "next class" card). */
  hero?: boolean;
}

/** Placeholder cards shaped like the app's lists, shown until the local data is read. */
export function SkeletonCards({ count = 3, hero = false }: SkeletonCardsProps) {
  return (
    <View
      style={{ gap: 12 }}
      accessibilityRole="progressbar"
      importantForAccessibility="no-hide-descendants"
    >
      {Array.from({ length: count }, (_, i) => (
        <Card key={i}>
          <View style={{ gap: 10 }}>
            <Skeleton width="35%" height={12} />
            <Skeleton width="80%" height={hero && i === 0 ? 22 : 16} />
            <Skeleton width="55%" height={12} />
            {hero && i === 0 ? <Skeleton height={8} radius={4} style={{ marginTop: 6 }} /> : null}
          </View>
        </Card>
      ))}
    </View>
  );
}
