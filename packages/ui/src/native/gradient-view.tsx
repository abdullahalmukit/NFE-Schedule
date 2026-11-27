import { useId, type ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

export interface GradientViewProps {
  /** Two or more colours, top-left to bottom-right. */
  colors: readonly string[];
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** A view with a diagonal linear gradient behind its children (react-native-svg). */
export function GradientView({ colors, children, style }: GradientViewProps) {
  const id = `g${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const last = Math.max(colors.length - 1, 1);
  return (
    <View style={[{ overflow: "hidden" }, style]}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            {colors.map((c, i) => (
              <Stop key={`${c}${i}`} offset={i / last} stopColor={c} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
      {children}
    </View>
  );
}
