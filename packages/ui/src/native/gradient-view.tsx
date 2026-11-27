import { useId, useState, type ReactNode } from "react";
import { View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

export interface GradientViewProps {
  /** Two or more colours, top-left to bottom-right. */
  colors: readonly string[];
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/**
 * A view with a diagonal linear gradient behind its children (react-native-svg).
 * The SVG is drawn at the view's measured size: percentage sizes on an
 * absolutely placed <Svg> fall back to 300 × 150 on Android, which cut the
 * gradient short. Until it is measured, the first colour fills the view.
 */
export function GradientView({ colors, children, style }: GradientViewProps) {
  const id = `g${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const last = Math.max(colors.length - 1, 1);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    const w = Math.ceil(width);
    const h = Math.ceil(height);
    setSize((s) => (s && s.w === w && s.h === h ? s : { w, h }));
  };
  return (
    <View onLayout={onLayout} style={[{ overflow: "hidden", backgroundColor: colors[0] }, style]}>
      {size && size.w > 0 && size.h > 0 ? (
        <Svg
          width={size.w}
          height={size.h}
          style={{ position: "absolute", top: 0, left: 0 }}
          pointerEvents="none"
        >
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
              {colors.map((c, i) => (
                <Stop key={`${c}${i}`} offset={i / last} stopColor={c} />
              ))}
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={size.w} height={size.h} fill={`url(#${id})`} />
        </Svg>
      ) : null}
      {children}
    </View>
  );
}
