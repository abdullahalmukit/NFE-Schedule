import { Pressable } from "react-native";
import { Card, Text, useTheme } from "@nfe/ui/native";

export interface DetailRow {
  label: string;
  value: string;
  /** Makes the value a link (teacher, room, section …). */
  onPress?: () => void;
}

/** Label on the left, value on the right, rows divided by a line (mockup 4 "Office room"). */
export function DetailRows({ rows }: { rows: DetailRow[] }) {
  const theme = useTheme();
  if (!rows.length) return null;
  return (
    <Card padding="md">
      {rows.map((r, i) => (
        <Pressable
          key={r.label}
          accessibilityRole={r.onPress ? "link" : undefined}
          onPress={r.onPress}
          disabled={!r.onPress}
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            gap: 16,
            paddingVertical: 12,
            borderTopWidth: i ? 1 : 0,
            borderTopColor: theme.color.border,
          }}
        >
          <Text color="textMuted">{r.label}</Text>
          <Text
            variant="bodyStrong"
            color={r.onPress ? "accent" : undefined}
            style={{ flexShrink: 1, textAlign: "right" }}
          >
            {r.value}
          </Text>
        </Pressable>
      ))}
    </Card>
  );
}
