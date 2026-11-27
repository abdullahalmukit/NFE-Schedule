import { router } from "expo-router";
import { useMemo, useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  addDays,
  dayIndexOfDate,
  defaultSlotId,
  fill,
  formatTime,
  freeRoomIds,
  localDigits,
  localIsoDate,
  localTime,
  roomMatches,
  roomUsesOn,
  t,
  toMinutes,
  versionInEffectFor,
  type MessageKey,
  type RoomUse,
} from "@nfe/core";
import {
  Card,
  ChoiceChip,
  IconButton,
  Pill,
  RoomCard,
  SelectButton,
  Text,
  TextField,
  useTheme,
} from "@nfe/ui/native";
import { useAuth } from "../../src/auth/auth-provider";
import { useNow } from "../../src/lib/use-now";
import { RoomTable } from "../../src/rooms/room-table";
import { SlotSheet } from "../../src/rooms/slot-sheet";
import { useRoutineData, type RoomInfo } from "../../src/routine/use-routine-data";
import { useSettings } from "../../src/settings/use-settings";
import { useSync } from "../../src/sync/sync-provider";

type View_ = "list" | "table";

/**
 * Screen 6 — Empty rooms (RM-1): search, day chips (the next date of each
 * working day), slot dropdown, "N of M rooms", room cards with a Lab badge,
 * and a table view. Works from the local routine (offline). Tap a room → N-9.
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
  const today = localIsoDate(now);
  const nowTime = localTime(now);

  // Each working day, in week order, on its next date from today.
  const days = useMemo(() => {
    const order = [0, 1, 2, 3, 4, 5, 6].map((i) => (week.start_day + i) % 7);
    return order
      .filter((d) => week.working_days.includes(d))
      .map((d) => {
        const offset = (d - dayIndexOfDate(today) + 7) % 7;
        return { day: d, date: addDays(today, offset) };
      });
  }, [week.start_day, week.working_days, today]);

  const [date, setDate] = useState<string | null>(null);
  const [slotId, setSlotId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View_>("list");
  const [picking, setPicking] = useState(false);

  // Nearest working day first.
  const chosen =
    date && days.some((d) => d.date === date)
      ? date
      : ([...days].sort((a, b) => a.date.localeCompare(b.date))[0]?.date ?? today);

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
  const autoSlot = local.data
    ? defaultSlotId(local.data.timeSlots, chosen === today ? nowTime : null)
    : null;
  const slot = timeSlots.find((s) => s.id === slotId) ?? timeSlots.find((s) => s.id === autoSlot);

  const uses = useMemo(
    () =>
      local.data
        ? roomUsesOn(local.data, chosen, (id) => local.names.batchOfSection(id))
        : new Map<string, RoomUse[]>(),
    [local.data, local.names, chosen],
  );

  const matching = useMemo(
    () => (query.trim() ? local.rooms.filter((r) => roomMatches(r.label, query)) : local.rooms),
    [local.rooms, query],
  );
  const free = useMemo(() => {
    if (!slot) return [] as RoomInfo[];
    const ids = new Set(
      freeRoomIds(
        uses,
        matching.map((r) => r.id),
        slot.start,
        slot.end,
      ),
    );
    return matching.filter((r) => ids.has(r.id));
  }, [uses, matching, slot]);

  const isNow =
    Boolean(slot) &&
    chosen === today &&
    toMinutes(nowTime) >= toMinutes(slot!.start) &&
    toMinutes(nowTime) < toMinutes(slot!.end);
  const hasVersion = local.data
    ? Boolean(versionInEffectFor(local.versions, local.data.semesterId, chosen))
    : false;

  const rangeText = (s: { start: string; end: string }) =>
    `${formatTime(s.start, "file", locale)} – ${formatTime(s.end, "file", locale)}`;

  const openRoom = (id: string) =>
    router.push({ pathname: "/room/[id]", params: { id, date: chosen } });

  const body = () => {
    if (!local.loaded) return null;
    if (auth.stage === "guest" && !guestRooms) {
      return (
        <Card>
          <Text color="textMuted">{tr("rm.guestOff")}</Text>
        </Card>
      );
    }
    if (!local.data || !hasVersion || !slot) {
      return (
        <Card>
          <Text color="textMuted">{tr(local.data ? "rt.noVersion" : "rt.noSemester")}</Text>
        </Card>
      );
    }
    if (view === "table") {
      return (
        <RoomTable
          rooms={matching}
          slots={timeSlots.map((s) => ({ ...s, label: formatTime(s.start, "file", locale) }))}
          selectedSlot={slot.id}
          userOf={(roomId, s) =>
            (uses.get(roomId) ?? []).find(
              (u) => toMinutes(u.start) < toMinutes(s.end) && toMinutes(s.start) < toMinutes(u.end),
            ) ?? null
          }
          groupOf={(u) =>
            local.names.slotGroup({ section_id: u.sectionId, lab_group_id: u.labGroupId })
          }
          locale={locale}
          onRoom={openRoom}
        />
      );
    }
    if (!free.length) {
      return (
        <Card>
          <Text color="textMuted">{tr(query.trim() ? "rm.noMatch" : "rm.none")}</Text>
        </Card>
      );
    }
    const rows: RoomInfo[][] = [];
    for (let i = 0; i < free.length; i += 2) rows.push(free.slice(i, i + 2));
    return (
      <View style={{ gap: 12 }}>
        {rows.map((pair) => (
          <View key={pair[0]!.id} style={{ flexDirection: "row", gap: 12 }}>
            {pair.map((r) => (
              <RoomCard
                key={r.id}
                building={r.building}
                number={r.number}
                badge={r.type === "lab" ? tr("rm.lab") : undefined}
                onPress={() => openRoom(r.id)}
              />
            ))}
            {pair.length === 1 ? <View style={{ flex: 1 }} /> : null}
          </View>
        ))}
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
          gap: 20,
          padding: theme.layout.screenPadding,
          paddingTop: insets.top + 16,
          paddingBottom: 24,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text variant="display" header>
              {tr("rm.title")}
            </Text>
            <Text color="textMuted">{fill(tr("rm.subtitle"), { dept })}</Text>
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
          {days.map((d) => (
            <ChoiceChip
              key={d.day}
              shape="pill"
              label={tr(`dayShort.${d.day}` as MessageKey)}
              selected={d.date === chosen}
              onPress={() => setDate(d.date)}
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

        {slot && hasVersion && !(auth.stage === "guest" && !guestRooms) ? (
          <View
            style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
          >
            <Text variant="heading" header>
              {tr(isNow ? "rm.availableNow" : "rm.available")}
            </Text>
            <Pill
              tone="accent"
              label={fill(tr("rm.count"), {
                n: localDigits(free.length, locale),
                total: localDigits(matching.length, locale),
              })}
            />
          </View>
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
