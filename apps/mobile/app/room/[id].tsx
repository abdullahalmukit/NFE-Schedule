import { router, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  courseColorIndex,
  fill,
  formatDuration,
  formatTime,
  isStudentSlot,
  localDigits,
  localIsoDate,
  roomTimeline,
  roomUsesOn,
  t,
  weekClassesOf,
  type MessageKey,
  type RoomUse,
} from "@nfe/core";
import {
  Card,
  ClassRow,
  FreeTimeBlock,
  IconButton,
  Pill,
  SectionHeader,
  Text,
  WeekScheduleRow,
  useTheme,
} from "@nfe/ui/native";
import { useAuth } from "../../src/auth/auth-provider";
import { dateLine } from "../../src/routine/dates";
import { useRoutineData } from "../../src/routine/use-routine-data";
import { useSettings } from "../../src/settings/use-settings";

const STATUS: Partial<Record<RoomUse["status"], MessageKey>> = {
  makeup: "rm.makeup",
  moved_here: "rm.moved",
  room_changed: "rm.changed",
};

/**
 * N-9 Room (RM-2): building, number, floor, type; the day's timeline with
 * the classes held there and the free stretches; then the week. `?date=`
 * picks the day (default today), e.g. the day chosen on Empty rooms.
 */
export default function RoomScreen() {
  const auth = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const setting = useSettings();
  const local = useRoutineData();
  const params = useLocalSearchParams<{ id: string; date?: string }>();
  const id = params.id;
  const locale = auth.locale;
  const tr = (key: MessageKey) => t(locale, key);
  const n = local.names;
  const week = setting("week");
  const dayNames = locale === "bn" ? week.day_names_bn : week.day_names_en;
  const today = localIsoDate(new Date());
  const date = params.date || today;

  const room = local.rooms.find((r) => r.id === id);
  const timeline = useMemo(() => {
    if (!local.data) return [];
    const uses = roomUsesOn(local.data, date, (s) => n.batchOfSection(s)).get(id) ?? [];
    return roomTimeline(uses, local.data.timeSlots);
  }, [local.data, n, date, id]);
  const held = timeline.filter((i) => i.kind === "busy").length;

  const weekList = useMemo(
    () => (local.data ? weekClassesOf(local.data, "room", id, today) : []),
    [local.data, id, today],
  );
  const weekTotal = weekList.reduce((s, d) => s + d.items.length, 0);

  const facts = room
    ? [
        room.buildingName && room.buildingName !== room.building ? room.buildingName : "",
        room.floor != null ? fill(tr("rm.floorN"), { n: localDigits(room.floor, locale) }) : "",
        tr(`room.type.${room.type}` as MessageKey),
        room.capacity != null
          ? fill(tr("rm.capacityN"), { n: localDigits(room.capacity, locale) })
          : "",
      ].filter(Boolean)
    : [];

  return (
    <ScrollView
      style={{ backgroundColor: theme.color.bg }}
      contentContainerStyle={{
        gap: 20,
        padding: theme.layout.screenPadding,
        paddingTop: insets.top + 16,
        paddingBottom: insets.bottom + 24,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <IconButton icon="back" label={tr("rt.back")} onPress={() => router.back()} />
        <Text variant="heading">{tr("rm.room")}</Text>
      </View>

      {!room ? (
        local.loaded ? (
          <Card>
            <Text color="textMuted">{tr("rm.notFound")}</Text>
          </Card>
        ) : null
      ) : (
        <>
          <View style={{ gap: 4 }}>
            <Text variant="small" color="textMuted">
              {room.building}
            </Text>
            <Text variant="display" header>
              {room.number}
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
              {room.type === "lab" ? <Pill label={tr("rm.lab")} tone="info" size="sm" /> : null}
              <Text color="textMuted">{facts.join(" · ")}</Text>
            </View>
          </View>

          <View style={{ gap: 8 }}>
            <SectionHeader
              title={dateLine(date, locale, dayNames)}
              meta={fill(tr("wk.count"), { n: localDigits(held, locale) })}
            />
            {timeline.length ? (
              <View style={{ gap: 8 }}>
                {timeline.map((item) =>
                  item.kind === "busy" ? (
                    <ClassRow
                      key={item.use.key}
                      time={formatTime(item.use.start, "file", locale)}
                      title={n.courseTitle(item.use.courseId)}
                      meta={[
                        n.courseCode(item.use.courseId),
                        n.slotGroup({
                          section_id: item.use.sectionId,
                          lab_group_id: item.use.labGroupId,
                        }),
                        n.teacherInitial(item.use.facultyId),
                        STATUS[item.use.status] ? tr(STATUS[item.use.status]!) : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                      colorIndex={courseColorIndex(n.courseCode(item.use.courseId))}
                      onPress={() => router.push(`/course/${item.use.courseId}`)}
                    />
                  ) : (
                    <FreeTimeBlock
                      key={`free-${item.start}`}
                      label={tr("rm.freeSlot")}
                      range={`${formatTime(item.start, "file", locale)} – ${formatTime(item.end, "file", locale)}`}
                      duration={formatDuration(item.minutes, locale)}
                    />
                  ),
                )}
              </View>
            ) : (
              <Card>
                <Text color="textMuted">{tr(local.data ? "rt.noVersion" : "rt.noSemester")}</Text>
              </Card>
            )}
          </View>

          <View style={{ gap: 8 }}>
            <SectionHeader
              title={tr("wk.thisWeek")}
              meta={fill(tr("wk.count"), { n: localDigits(weekTotal, locale) })}
            />
            {weekList.length ? (
              <View>
                {weekList.map((d, i) => (
                  <WeekScheduleRow
                    key={d.day}
                    day={tr(`dayShort.${d.day}` as MessageKey)}
                    items={d.items.map((it) => ({
                      time: formatTime(it.start, "file", locale),
                      label: n.slotGroup(it.slot),
                      highlight: local.own ? isStudentSlot(it.slot, local.own) : false,
                    }))}
                    last={i === weekList.length - 1}
                  />
                ))}
              </View>
            ) : (
              <Card>
                <Text color="textMuted">{tr("wk.none")}</Text>
              </Card>
            )}
          </View>
        </>
      )}
    </ScrollView>
  );
}
