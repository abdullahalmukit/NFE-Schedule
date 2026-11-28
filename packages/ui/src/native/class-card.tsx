import { Pressable, View } from "react-native";
import { courseTone } from "../theme";
import { ClassChip } from "./class-chip";
import { GradientView } from "./gradient-view";
import { ProgressBar } from "./progress-bar";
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
  /** Today only: the class is running or already over. */
  live?: "ongoing" | "ended";
  /** "Ongoing" / "Ended", shown on the right of the card. */
  liveLabel?: string;
  /** Running class: time passed of its length, shown under the card. */
  progress?: { value: number; passed: string; left: string };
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

/** Pill in the card's top-right corner (lab group, "Ongoing", "Ended"). */
function CornerPill({
  label,
  color,
  background,
  dot,
}: {
  label: string;
  color: string;
  background: string;
  dot?: string;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        backgroundColor: background,
        borderRadius: 999,
        paddingHorizontal: 8,
        paddingVertical: 2,
      }}
    >
      {dot ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: dot }} /> : null}
      <Text variant="smallStrong" rawColor={color} style={{ fontSize: 11, lineHeight: 15 }}>
        {label}
      </Text>
    </View>
  );
}

/**
 * Routine daily card: time rail (start · dotted line · end) and a gradient
 * course card; today a running class says "Ongoing" with a live progress bar
 * under the card, and a finished one says "Ended".
 */
export function ClassCard(p: ClassCardProps) {
  const t = useTheme();
  const c = courseTone(t.name, p.colorIndex);
  const dot = t.name === "dark" ? c.fill2 : c.onTint;
  const ended = p.live === "ended";
  return (
    <View style={{ flexDirection: "row", gap: 10 }}>
      <View style={{ width: 46, alignItems: "center", paddingVertical: 2 }}>
        <Text variant="smallStrong" color={ended ? "textMuted" : undefined}>
          {p.start}
        </Text>
        <DottedLine color={dot} />
        <Text variant="small" color="textMuted">
          {p.end}
        </Text>
      </View>
      <View style={{ flex: 1, gap: 8 }}>
        <GradientView
          colors={[c.fill, c.fill2]}
          style={{
            borderRadius: t.radius.card,
            padding: 12,
            opacity: p.cancelled ? 0.7 : ended ? 0.55 : 1,
          }}
        >
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable accessibilityRole="button" onPress={p.onPress} style={{ flex: 1 }}>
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
            {p.badge || (p.live && p.liveLabel) ? (
              <View style={{ alignItems: "flex-end", gap: 6 }}>
                {p.live && p.liveLabel ? (
                  <CornerPill
                    label={p.liveLabel}
                    color={p.live === "ongoing" ? t.color.bg : c.onFill}
                    background={p.live === "ongoing" ? t.color.text : c.chip}
                    dot={p.live === "ongoing" ? t.color.accent : undefined}
                  />
                ) : null}
                {p.badge ? (
                  <CornerPill label={p.badge} color={t.color.bg} background={t.color.text} />
                ) : null}
              </View>
            ) : null}
          </View>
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
        {p.progress ? (
          <View style={{ gap: 4, paddingHorizontal: 2 }}>
            <ProgressBar
              value={p.progress.value}
              color={t.name === "dark" ? c.onTint : c.fill}
              track={t.color.border}
              accessibilityLabel={`${p.progress.passed} · ${p.progress.left}`}
            />
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text variant="small" color="textMuted">
                {p.progress.passed}
              </Text>
              <Text variant="smallStrong">{p.progress.left}</Text>
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}
