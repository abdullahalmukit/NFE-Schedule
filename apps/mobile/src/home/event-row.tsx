import { View } from "react-native";
import type { GradientName } from "@nfe/ui";
import { DateTile, Pill, Text } from "@nfe/ui/native";

export interface EventRowProps {
  /** "NOV" */
  month: string;
  /** "28" */
  day: string;
  title: string;
  /** "0531-1103 · [Course title]" */
  meta: string;
  pills: { label: string; tone?: "warning" | "neutral" }[];
  /** Colour of the date tile (exams and deadlines differ). */
  gradient?: GradientName;
}

/** One exam or deadline on Home, drawn like the Academics card (mockup 5). */
export function EventRow({ month, day, title, meta, pills, gradient }: EventRowProps) {
  return (
    <View style={{ flexDirection: "row", gap: 12, paddingVertical: 10 }}>
      <DateTile month={month} day={day} gradient={gradient} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text variant="bodyStrong" numberOfLines={2}>
          {title}
        </Text>
        {meta ? (
          <Text variant="small" color="textMuted" numberOfLines={1}>
            {meta}
          </Text>
        ) : null}
        {pills.length ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {pills.map((p) => (
              <Pill key={p.label} label={p.label} tone={p.tone} size="sm" />
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}
