import { Pressable, ScrollView, View } from "react-native";
import {
  colorSequence,
  dayIndexOfDate,
  formatTime,
  gridCells,
  localDigits,
  t,
  type CourseColorMap,
  type DayRoutine,
  type GridCell,
  type Locale,
  type MessageKey,
  type RoutineEntry,
  type TimeSlotRow,
} from "@nfe/core";
import { courseTone } from "@nfe/ui";
import { Text, useTheme } from "@nfe/ui/native";
import type { Names } from "./use-routine-data";

const COL = 76;
const LANE = 52;
const DAY_COL = 56;

export interface WeekGridProps {
  days: DayRoutine[];
  timeSlots: TimeSlotRow[];
  workingDays: readonly number[];
  today: string;
  names: Names;
  locale: Locale;
  /** Course colours of the routine shown (`sectionColorMap`). */
  colorMap?: CourseColorMap;
  onOpen: (e: RoutineEntry, date: string) => void;
}

/** Classes that overlap in one day go on separate lanes. */
function lanes(cells: GridCell[]): { cell: GridCell; lane: number }[] {
  const ends: number[] = [];
  return [...cells]
    .sort((a, b) => a.col - b.col)
    .map((cell) => {
      let lane = ends.findIndex((end) => end <= cell.col);
      if (lane < 0) lane = ends.length;
      ends[lane] = cell.col + cell.span;
      return { cell, lane };
    });
}

/** N-2 weekly view: working days as rows × time slots, compact coloured cells (RT-3). */
export function WeekGrid(p: WeekGridProps) {
  const theme = useTheme();
  const slots = [...p.timeSlots].sort((a, b) => a.position - b.position);
  const rows = p.days.filter((d) => p.workingDays.includes(dayIndexOfDate(d.date)));
  const width = slots.length * COL;
  // Per day: each course its own colour, two classes in a row never the same.
  const colorsOf = (d: DayRoutine) => {
    const seq = colorSequence(
      d.entries.map((e) => p.names.courseCode(e.courseId)),
      p.colorMap,
    );
    return new Map(d.entries.map((e, i) => [e.key, seq[i] ?? 0]));
  };

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View>
        <View style={{ flexDirection: "row", marginLeft: DAY_COL, marginBottom: 8 }}>
          {slots.map((s) => (
            <Text key={s.id} variant="caption" color="textMuted" style={{ width: COL }}>
              {formatTime(s.start_time, "file", p.locale)}
            </Text>
          ))}
        </View>
        {rows.map((d) => {
          const placed = lanes(gridCells(d.entries, slots));
          const laneCount = Math.max(1, ...placed.map((x) => x.lane + 1));
          const isToday = d.date === p.today;
          return (
            <View
              key={d.date}
              style={{
                flexDirection: "row",
                borderTopWidth: 1,
                borderTopColor: theme.color.border,
                paddingVertical: 6,
              }}
            >
              <View style={{ width: DAY_COL, justifyContent: "center" }}>
                <Text variant="smallStrong" color={isToday ? "accent" : "textMuted"}>
                  {t(p.locale, `dayShort.${dayIndexOfDate(d.date)}` as MessageKey)}
                </Text>
                <Text variant="caption" color={isToday ? "accent" : "textMuted"}>
                  {localDigits(Number(d.date.slice(8)), p.locale)}
                </Text>
              </View>
              <View style={{ width, height: laneCount * LANE }}>
                {d.off ? (
                  <Text variant="small" color="textMuted" style={{ marginTop: 16 }}>
                    {d.off.title || t(p.locale, `rt.off.${d.off.type}` as MessageKey)}
                  </Text>
                ) : null}
                {placed.map(({ cell, lane }) => {
                  const e = cell.entry;
                  const code = p.names.courseCode(e.courseId);
                  const tone = courseTone(theme.name, colorsOf(d).get(e.key) ?? 0);
                  const cancelled = e.status === "cancelled";
                  return (
                    <Pressable
                      key={e.key}
                      accessibilityRole="button"
                      accessibilityLabel={`${p.names.courseTitle(e.courseId)}, ${formatTime(e.start, "file", p.locale)}`}
                      onPress={() => p.onOpen(e, d.date)}
                      style={{
                        position: "absolute",
                        left: cell.col * COL,
                        top: lane * LANE,
                        width: cell.span * COL - 4,
                        height: LANE - 4,
                        borderRadius: 10,
                        padding: 6,
                        backgroundColor: tone.fill,
                        opacity: cancelled ? 0.5 : 1,
                      }}
                    >
                      <Text
                        variant="smallStrong"
                        rawColor={tone.onFill}
                        numberOfLines={1}
                        strikeThrough={cancelled}
                      >
                        {code}
                      </Text>
                      <Text variant="caption" rawColor={tone.onFill} numberOfLines={1}>
                        {p.names.room(e.roomId)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}
