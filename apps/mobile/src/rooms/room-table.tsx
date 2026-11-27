import { Pressable, ScrollView, View } from "react-native";
import { t, type Locale, type RoomUse } from "@nfe/core";
import { Text, useTheme } from "@nfe/ui/native";
import type { RoomInfo } from "../routine/use-routine-data";

export interface RoomTableProps {
  rooms: RoomInfo[];
  /** Columns: the days of the week (or time slots) with their display label ("Sat"). */
  slots: { id: string; start: string; end: string; label: string }[];
  /** Outlined column (today). */
  selectedSlot: string | null;
  /** Who uses a room in a column, or null when it is free. */
  userOf: (roomId: string, slot: { id: string; start: string; end: string }) => RoomUse | null;
  /** Columns without a routine show "—". */
  offColumn?: (id: string) => boolean;
  /** "263-A" for a use. */
  groupOf: (use: RoomUse) => string;
  locale: Locale;
  onRoom: (id: string) => void;
}

const ROOM_W = 96;
const CELL_W = 72;
const ROW_H = 48;

/**
 * Table view of Empty rooms (RM-1): rooms down, the days of the week across
 * for one slot; a free cell is green, a used one shows the section. Today's
 * column is outlined. Tap a row → N-9.
 */
export function RoomTable({
  rooms,
  slots,
  selectedSlot,
  userOf,
  groupOf,
  locale,
  onRoom,
  offColumn,
}: RoomTableProps) {
  const theme = useTheme();
  const cellStyle = (slotId: string) => ({
    width: CELL_W,
    height: ROW_H - 8,
    marginHorizontal: 2,
    borderRadius: 8,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    borderWidth: slotId === selectedSlot ? 2 : 0,
    borderColor: theme.color.accent,
  });
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View>
        <View style={{ flexDirection: "row", alignItems: "center", height: 32 }}>
          <View style={{ width: ROOM_W }} />
          {slots.map((s) => (
            <View key={s.id} style={{ width: CELL_W, marginHorizontal: 2, alignItems: "center" }}>
              <Text variant="smallStrong" color={s.id === selectedSlot ? "accent" : "textMuted"}>
                {s.label}
              </Text>
            </View>
          ))}
        </View>
        {rooms.map((r) => (
          <Pressable
            key={r.id}
            accessibilityRole="button"
            accessibilityLabel={r.label}
            onPress={() => onRoom(r.id)}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              height: ROW_H,
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <View style={{ width: ROOM_W }}>
              <Text variant="caption" color="textMuted">
                {r.building}
              </Text>
              <Text variant="bodyStrong">{r.number}</Text>
            </View>
            {slots.map((s) => {
              const off = offColumn?.(s.id) ?? false;
              const use = off ? null : userOf(r.id, s);
              return (
                <View
                  key={s.id}
                  style={{
                    ...cellStyle(s.id),
                    backgroundColor: use || off ? theme.color.surface : theme.color.accentSoft,
                  }}
                >
                  <Text
                    variant="smallStrong"
                    color={off ? "textFaint" : use ? "textMuted" : "accent"}
                    numberOfLines={1}
                  >
                    {off ? "—" : use ? groupOf(use) : t(locale, "rm.free")}
                  </Text>
                </View>
              );
            })}
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}
