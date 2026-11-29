import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  defaultSlotId,
  fill,
  formatTime,
  localDigits,
  localIsoDate,
  localTime,
  roomMatches,
  shortDate,
  t,
  toMinutes,
  upcomingWorkingDays,
  weekRoomAvailability,
  type MessageKey,
  type RoomUse,
} from "@nfe/core";
import { gradientStops, ON_GRADIENT, type GradientName } from "@nfe/ui";
import {
  Card,
  ChoiceChip,
  GradientView,
  IconButton,
  SelectButton,
  Text,
  TextField,
  useTheme,
  SkeletonCards,
} from "@nfe/ui/native";
import { useAuth } from "../../src/auth/auth-provider";
import { useNow } from "../../src/lib/use-now";
import { RoomTable } from "../../src/rooms/room-table";
import { SlotSheet } from "../../src/rooms/slot-sheet";
import { useRoutineData } from "../../src/routine/use-routine-data";
import { useSettings } from "../../src/settings/use-settings";
import { useSync } from "../../src/sync/sync-provider";

type View_ = "list" | "table";
const DAY_GRADIENTS: GradientName[] = ["forest", "ocean", "berry", "sunset", "amber", "hero"];
const WHITE = ON_GRADIENT;

/**
 * Screen 6 — Empty rooms (RM-1): every working day on one page, each on its
 * next date from today, with the rooms free in one time slot. Search, slot
 * dropdown, compact room tiles with a Lab mark, and a table view (rooms ×
 * days). Works from the local routine (offline). Tap a room → N-9.
 */
export default function RoomsTab() {
  const auth = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sync = useSync();
  const setting = useSettings();
  const local = useRoutineData();
  const now = useNow();
  const locale = auth.locale;
  const tr = (key: MessageKey) => t(locale, key);

  const week = setting("week");
  const dept = setting("department").code;
  const guestRooms = setting("guest.access").rooms;
  const dayNames = locale === "bn" ? week.day_names_bn : week.day_names_en;
  const today = localIsoDate(now);
  const nowTime = localTime(now);

  const days = useMemo(
    () => upcomingWorkingDays(today, week.start_day, week.working_days),
    [today, week.start_day, week.working_days],
  );

  const [slotId, setSlotId] = useState<string | null>(null);
  const [dayFilter, setDayFilter] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View_>("list");
  const [picking, setPicking] = useState(false);

  const timeSlots = useMemo(
    () =>
      [...(local.data?.timeSlots ?? [])]
        .sort((a, b) => a.position - b.position)
        .map((s) => ({
          id: s.id,
          start: s.start_time.slice(0, 5),
          end: s.end_time.slice(0, 5),
        })),
    [local.data],
  );
  const todayWorks = days.some((d) => d.date === today);
  const autoSlot = local.data
    ? defaultSlotId(local.data.timeSlots, todayWorks ? nowTime : null)
    : null;
  const slot = timeSlots.find((s) => s.id === slotId) ?? timeSlots.find((s) => s.id === autoSlot);

  const matching = useMemo(
    () => (query.trim() ? local.rooms.filter((r) => roomMatches(r.label, query)) : local.rooms),
    [local.rooms, query],
  );
  const allWeekRooms = useMemo(
    () =>
      local.data && slot
        ? weekRoomAvailability(
            local.data,
            days,
            matching.map((r) => r.id),
            slot,
            (id) => local.names.batchOfSection(id),
          )
        : [],
    [local.data, local.names, days, matching, slot],
  );
  const roomById = useMemo(() => new Map(local.rooms.map((r) => [r.id, r])), [local.rooms]);

  const isNowSlot =
    Boolean(slot) &&
    todayWorks &&
    toMinutes(nowTime) >= toMinutes(slot!.start) &&
    toMinutes(nowTime) < toMinutes(slot!.end);
  const blocked = auth.stage === "guest" && !guestRooms;
  const anyVersion = allWeekRooms.some((d) => d.hasVersion);
  // Day chips: all days (default) or one day.
  const weekRooms =
    dayFilter === null ? allWeekRooms : allWeekRooms.filter((d) => d.day === dayFilter);

  const rangeText = (s: { start: string; end: string }) =>
    `${formatTime(s.start, "file", locale)} – ${formatTime(s.end, "file", locale)}`;

  const openRoom = (id: string, date: string) =>
    router.push({ pathname: "/room/[id]", params: { id, date } });

  const overlapping = (uses: Map<string, RoomUse[]>, roomId: string) =>
    slot
      ? ((uses.get(roomId) ?? []).find(
          (u) =>
            toMinutes(u.start) < toMinutes(slot.end) && toMinutes(slot.start) < toMinutes(u.end),
        ) ?? null)
      : null;

  const body = () => {
    if (!local.loaded) return <SkeletonCards />;
    if (blocked) {
      return (
        <Card>
          <Text color="textMuted">{tr("rm.guestOff")}</Text>
        </Card>
      );
    }
    if (!local.data || !anyVersion || !slot) {
      return (
        <Card>
          <Text color="textMuted">{tr(local.data ? "rt.noVersion" : "rt.noSemester")}</Text>
        </Card>
      );
    }
    if (view === "table") {
      const byDate = new Map(weekRooms.map((d) => [d.date, d]));
      return (
        <Card padding="md">
          <RoomTable
            rooms={matching}
            slots={weekRooms.map((d) => ({
              id: d.date,
              start: slot.start,
              end: slot.end,
              label: tr(`dayShort.${d.day}` as MessageKey),
            }))}
            selectedSlot={todayWorks ? today : null}
            offColumn={(date) => !byDate.get(date)?.hasVersion}
            userOf={(roomId, col) => {
              const d = byDate.get(col.id);
              return d ? overlapping(d.uses, roomId) : null;
            }}
            groupOf={(u) =>
              local.names.slotGroup({ section_id: u.sectionId, lab_group_id: u.labGroupId })
            }
            locale={locale}
            onRoom={(id) => openRoom(id, weekRooms[0]?.date ?? today)}
          />
        </Card>
      );
    }
    return (
      <View style={{ gap: 14 }}>
        {weekRooms.map((d) => {
          const i = days.findIndex((x) => x.day === d.day);
          const isToday = d.date === today;
          const cells = d.free.map((id) => roomById.get(id)).filter((r) => r !== undefined);
          const rows: (typeof cells)[] = [];
          for (let k = 0; k < cells.length; k += 4) rows.push(cells.slice(k, k + 4));
          return (
            <View
              key={d.date}
              style={{
                borderRadius: theme.radius.card,
                overflow: "hidden",
                backgroundColor: theme.color.surface,
                borderWidth: isToday ? 2 : 0,
                borderColor: theme.color.accent,
              }}
            >
              <GradientView
                colors={gradientStops(DAY_GRADIENTS[i % DAY_GRADIENTS.length]!)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text variant="bodyBold" rawColor={WHITE}>
                    {dayNames[d.day] ?? tr(`dayShort.${d.day}` as MessageKey)}
                    {isToday ? ` · ${tr("home.when.today")}` : ""}
                  </Text>
                  <Text variant="small" rawColor={WHITE} style={{ opacity: 0.9 }}>
                    {shortDate(d.date, locale)}
                  </Text>
                </View>
                <View
                  style={{
                    borderRadius: 999,
                    paddingHorizontal: 10,
                    paddingVertical: 2,
                    backgroundColor: "rgba(255,255,255,0.22)",
                  }}
                >
                  <Text variant="smallStrong" rawColor={WHITE}>
                    {!d.hasVersion
                      ? tr("rm.dayOff")
                      : d.free.length
                        ? fill(tr("rm.dayCount"), { n: localDigits(d.free.length, locale) })
                        : tr("rm.dayNone")}
                  </Text>
                </View>
              </GradientView>
              {d.hasVersion && cells.length ? (
                <View style={{ padding: 10, gap: 6 }}>
                  {rows.map((row) => (
                    <View key={row[0]!.id} style={{ flexDirection: "row", gap: 6 }}>
                      {row.map((r) => (
                        <Pressable
                          key={r.id}
                          accessibilityRole="button"
                          accessibilityLabel={r.label}
                          onPress={() => openRoom(r.id, d.date)}
                          style={({ pressed }) => ({
                            flex: 1,
                            borderRadius: 12,
                            paddingHorizontal: 8,
                            paddingVertical: 6,
                            backgroundColor: pressed
                              ? theme.color.accentSoft
                              : theme.color.surfaceRaised,
                          })}
                        >
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                            <Text
                              variant="small"
                              color="textMuted"
                              numberOfLines={1}
                              style={{ fontSize: 11, lineHeight: 15, flexShrink: 1 }}
                            >
                              {r.building}
                            </Text>
                            {r.type === "lab" ? (
                              <Text
                                variant="smallStrong"
                                color="info"
                                style={{ fontSize: 10, lineHeight: 14 }}
                              >
                                {tr("rm.lab")}
                              </Text>
                            ) : null}
                          </View>
                          <Text variant="bodyBold" numberOfLines={1}>
                            {r.number}
                          </Text>
                        </Pressable>
                      ))}
                      {Array.from({ length: 4 - row.length }, (_, k) => (
                        <View key={k} style={{ flex: 1 }} />
                      ))}
                    </View>
                  ))}
                </View>
              ) : d.hasVersion && query.trim() ? (
                <Text variant="small" color="textMuted" style={{ padding: 12 }}>
                  {tr("rm.noMatch")}
                </Text>
              ) : null}
            </View>
          );
        })}
      </View>
    );
  };

  return (
    <>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={sync.syncing}
            onRefresh={() => void sync.refresh()}
            tintColor={theme.color.accent}
          />
        }
        style={{ backgroundColor: theme.color.bg }}
        contentContainerStyle={{
          gap: 16,
          padding: 16,
          paddingTop: insets.top + 16,
          paddingBottom: 24,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text variant="display" color="info" header>
              {tr("rm.title")}
            </Text>
            <Text variant="small" color="textMuted">
              {fill(tr("rm.subtitle"), { dept })} · {tr("rm.allDays")}
            </Text>
          </View>
          <IconButton
            icon={view === "list" ? "table" : "grid"}
            label={tr(view === "list" ? "rm.tableView" : "rm.listView")}
            onPress={() => setView(view === "list" ? "table" : "list")}
          />
        </View>

        <TextField
          value={query}
          onChangeText={setQuery}
          label={tr("rm.search")}
          placeholder={tr("rm.search")}
          icon="search"
          shape="pill"
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          <ChoiceChip
            shape="pill"
            label={tr("rm.dayAll")}
            selected={dayFilter === null}
            onPress={() => setDayFilter(null)}
          />
          {days.map((d) => (
            <ChoiceChip
              key={d.day}
              shape="pill"
              label={tr(`dayShort.${d.day}` as MessageKey)}
              selected={dayFilter === d.day}
              onPress={() => setDayFilter(d.day)}
            />
          ))}
        </ScrollView>

        {slot ? (
          <SelectButton
            label={tr("rm.slot")}
            value={rangeText(slot)}
            onPress={() => setPicking(true)}
          />
        ) : null}

        {slot && anyVersion && !blocked ? (
          <Text variant="heading" header>
            {tr(isNowSlot ? "rm.availableNow" : "rm.available")}
          </Text>
        ) : null}

        {body()}
      </ScrollView>

      <SlotSheet
        open={picking}
        slots={timeSlots.map((s) => ({
          id: s.id,
          label: rangeText(s),
        }))}
        value={slot?.id ?? null}
        locale={locale}
        onPick={setSlotId}
        onClose={() => setPicking(false)}
      />
    </>
  );
}
