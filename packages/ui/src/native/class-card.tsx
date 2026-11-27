import { Pressable, View } from "react-native";
import { courseTone } from "../theme";
import { ClassChip } from "./class-chip";
import { GradientView } from "./gradient-view";
import { Text } from "./text";
import { useTheme } from "./ui-provider";

export interface ClassCardProps {
  start: string;
  end: string;
  title: string;
  /** "0531-1104 · Lab" */
  meta: string;
  teacher: string;
  room: string;
  /** Lab group badge, e.g. "A1". */
  badge?: string;
  colorIndex: number;
  /** Exception text shown on the card, e.g. "Cancelled". */
  status?: string;
  cancelled?: boolean;
  teacherLabel?: string;
  roomLabel?: string;
  onPress?: () => void;
  onTeacher?: () => void;
  onRoom?: () => void;
}

const DOTS = Array.from({ length: 40 }, (_, i) => i);

/**
 * Dotted line between the start and end time. The dots are placed absolutely,
 * so they fill the height the card gives the rail and never stretch the card.
 */
function DottedLine({ color }: { color: string }) {
  return (
    <View style={{ flex: 1, width: 3, minHeight: 8, marginVertical: 4, overflow: "hidden" }}>
      <View style={{ position: "absolute", top: 0, left: 0 }}>
        {DOTS.map((i) => (
          <View
            key={i}
            style={{
              width: 3,
              height: 3,
              borderRadius: 2,
              backgroundColor: color,
              marginBottom: 4,
            }}
          />
        ))}
      </View>
    </View>
  );
}

/** Routine daily card: time rail (start · dotted line · end) and a gradient course card. */
export function ClassCard(p: ClassCardProps) {
  const t = useTheme();
  const c = courseTone(t.name, p.colorIndex);
  const dot = t.name === "dark" ? c.fill2 : c.onTint;
  return (
    <View style={{ flexDirection: "row", gap: 10 }}>
      <View style={{ width: 46, alignItems: "center", paddingVertical: 2 }}>
        <Text variant="smallStrong">{p.start}</Text>
        <DottedLine color={dot} />
        <Text variant="small" color="textMuted">
          {p.end}
        </Text>
      </View>
      <GradientView
        colors={[c.fill, c.fill2]}
        style={{
          flex: 1,
          borderRadius: t.radius.card,
          padding: 12,
          opacity: p.cancelled ? 0.7 : 1,
        }}
      >
        <Pressable accessibilityRole="button" onPress={p.onPress} style={{ paddingRight: 36 }}>
          <Text
            variant="bodyBold"
            rawColor={c.onFill}
            strikeThrough={p.cancelled}
            numberOfLines={2}
          >
            {p.title}
          </Text>
          <Text variant="small" rawColor={c.onFill} style={{ opacity: 0.85 }} numberOfLines={1}>
            {p.meta}
          </Text>
        </Pressable>
        {p.badge ? (
          <View
            style={{
              position: "absolute",
              top: 12,
              right: 12,
              backgroundColor: t.color.text,
              borderRadius: 6,
              paddingHorizontal: 6,
              paddingVertical: 1,
            }}
          >
            <Text variant="smallStrong" color="bg" style={{ fontSize: 11, lineHeight: 15 }}>
              {p.badge}
            </Text>
          </View>
        ) : null}
        {p.status ? (
          <View
            style={{
              alignSelf: "flex-start",
              marginTop: 6,
              borderRadius: 999,
              paddingHorizontal: 8,
              paddingVertical: 2,
              backgroundColor: "rgba(255,255,255,0.2)",
            }}
          >
            <Text
              variant="smallStrong"
              rawColor={c.onFill}
              style={{ fontSize: 12, lineHeight: 16 }}
            >
              {p.status}
            </Text>
          </View>
        ) : null}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
          <ClassChip
            icon="user"
            label={p.teacher}
            accessibilityLabel={p.teacherLabel}
            color={c.onFill}
            background={c.chip}
            onPress={p.onTeacher}
          />
          <ClassChip
            icon="pin"
            label={p.room}
            accessibilityLabel={p.roomLabel}
            color={c.onFill}
            background={c.chip}
            onPress={p.onRoom}
          />
        </View>
      </GradientView>
    </View>
  );
}
