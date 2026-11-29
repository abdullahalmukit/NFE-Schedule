import { Link, router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { PanResponder, RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  addDays,
  changedSlotIds,
  dayIndexOfDate,
  fill,
  liveStates,
  localDigits,
  localIsoDate,
  localTime,
  routineFor,
  sectionColorMap,
  t,
  weekDates,
  type MessageKey,
  type RoutineEntry,
  type Student,
} from "@nfe/core";
import {
  Button,
  Card,
  DateStrip,
  GradientView,
  IconButton,
  SegmentedControl,
  Text,
  useTheme,
  SkeletonCards,
} from "@nfe/ui/native";
import { gradientStops, ON_GRADIENT } from "@nfe/ui";
import { useAuth } from "../../src/auth/auth-provider";
import { useNow } from "../../src/lib/use-now";
import { ClassSheet } from "../../src/routine/class-sheet";
import { dateLine, shortDate } from "../../src/routine/dates";
import { DayView } from "../../src/routine/day-view";
import { str, useRoutineData } from "../../src/routine/use-routine-data";
import { WeekGrid } from "../../src/routine/week-grid";
import { useSettings } from "../../src/settings/use-settings";
import { FreshnessLabel } from "../../src/sync/freshness-label";
import { useSync } from "../../src/sync/sync-provider";

type Mode = "daily" | "weekly";

const NO_EXTRA: Student["extra"] = [];

/**
 * Routine tab: screen 3 (daily) and N-2 (weekly). `?section=&lab=` shows
 * another section without changing one's own (RT-4); `?date=` and
 * `?view=weekly` open a given day or the week (Home's "Full week").
 */
export default function RoutineTab() {
  const auth = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sync = useSync();
  const setting = useSettings();
  const local = useRoutineData();
  const now = useNow(15_000);
  const locale = auth.locale;
  const tr = (key: MessageKey) => t(locale, key);
  const params = useLocalSearchParams<{
    section?: string;
    lab?: string;
    date?: string;
    view?: string;
  }>();

  const today = localIsoDate(now);
  const [date, setDate] = useState(params.date || today);
  const [mode, setMode] = useState<Mode>(params.view === "weekly" ? "weekly" : "daily");
  const [open, setOpen] = useState<{ entry: RoutineEntry; date: string } | null>(null);
  useEffect(() => {
    if (params.date) setDate(params.date);
  }, [params.date]);
  useEffect(() => {
    if (params.view === "weekly" || params.view === "daily") setMode(params.view);
  }, [params.view]);

  const week = setting("week");
  const department = setting("department");
  const deptName = locale === "bn" ? department.name_bn : department.name_en;
  const dayNames = locale === "bn" ? week.day_names_bn : week.day_names_en;
  const n = local.names;
  const own = local.own;

  // RT-4: another section from the params, else the student's own class
  // (a teacher's own classes for a faculty account, FAC-3).
  const viewing: Student | null = params.section
    ? {
        batchId: n.batchOfSection(params.section),
        sectionId: params.section,
        labGroupId: params.lab || null,
        extra: own && own.sectionId === params.section ? own.extra : NO_EXTRA,
      }
    : local.viewer;
  const isOwn =
    Boolean(own) &&
    (!params.section ||
      (params.section === own!.sectionId && (params.lab || null) === own!.labGroupId));

  const dates = weekDates(date, week.start_day);
  const days = useMemo(
    () => (local.data && viewing ? dates.map((d) => routineFor(local.data!, viewing, d)) : []),
    // `dates` follows `date` and the start day.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      local.data,
      viewing?.sectionId,
      viewing?.labGroupId,
      viewing?.extra,
      viewing?.teacher,
      date,
      week.start_day,
    ],
  );
  const day = days.find((d) => d.date === date);
  const colorMap = useMemo(
    () =>
      local.data
        ? sectionColorMap(local.data.slots, viewing, n.courseCode)
        : new Map<string, number>(),
    // `viewing` is rebuilt every render; its section and extra courses are what count.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [local.data, viewing?.sectionId, viewing?.extra, n],
  );

  const badgeDays = setting("changed_badge_days");
  const changed = useMemo(
    () =>
      local.data ? changedSlotIds(local.data, today, Date.now(), badgeDays) : new Set<string>(),
    [local.data, today, badgeDays],
  );
  const live = useMemo(
    () => (day && date === today ? liveStates(day.entries, localTime(now)) : new Map()),
    [day, date, today, now],
  );

  // RT-10: swipe left / right between days.
  const swipeTo = useRef((delta: number) => setDate((d) => addDays(d, delta)));
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
      onPanResponderRelease: (_, g) => {
        if (g.dx < -60) swipeTo.current(1);
        else if (g.dx > 60) swipeTo.current(-1);
      },
    }),
  ).current;

  const semesterName = str(local.semester?.name);
  const scheduled = local.data
    ? local.versions
        .filter(
          (v) =>
            v.semester_id === local.data!.semesterId &&
            v.status === "published" &&
            (v.effective_from ?? "") > today,
        )
        .sort((a, b) => (a.effective_from ?? "").localeCompare(b.effective_from ?? ""))[0]
    : undefined;

  const teaching = viewing?.teacher ?? null;
  const showing = teaching
    ? `${tr("home.teaching")} · ${n.teacherInitial(teaching.facultyId)}`
    : viewing
      ? [
          n.section(viewing.sectionId),
          viewing.labGroupId
            ? fill(tr("onb.labShort"), { g: n.labGroup(viewing.labGroupId) })
            : null,
        ]
          .filter(Boolean)
          .join(" · ")
      : "";

  const body = () => {
    if (!local.loaded) return <SkeletonCards />;
    if (!viewing) {
      return (
        <Card>
          <View style={{ gap: 12 }}>
            <Text color="textMuted">{tr("rt.pickSection")}</Text>
            <Button
              label={tr("rt.pickSectionButton")}
              onPress={() => router.push("/choose-class?view=1")}
            />
          </View>
        </Card>
      );
    }
    if (!local.data || !days.some((d) => d.versionId || d.off)) {
      return (
        <Card>
          <Text color="textMuted">{tr(local.data ? "rt.noVersion" : "rt.noSemester")}</Text>
        </Card>
      );
    }
    if (mode === "weekly") {
      return days.some((d) => d.entries.length) ? (
        <WeekGrid
          days={days}
          timeSlots={[...local.data.timeSlots]}
          workingDays={local.data.workingDays ?? week.working_days}
          today={today}
          names={n}
          locale={locale}
          colorMap={colorMap}
          onOpen={(entry, d) => setOpen({ entry, date: d })}
        />
      ) : (
        <Card>
          <Text color="textMuted">{tr("rt.weekEmpty")}</Text>
        </Card>
      );
    }
    return day ? (
      <View {...pan.panHandlers}>
        <DayView
          day={day}
          names={n}
          locale={locale}
          changed={changed}
          live={live}
          isToday={date === today}
          colorMap={colorMap}
          sectionId={viewing.sectionId}
          courseOfSlot={(id) => local.data?.slots.find((s) => s.id === id)?.course_id ?? null}
          onOpen={(entry) => setOpen({ entry, date })}
          onTeacher={(id) => router.push(`/teacher/${id}`)}
          onRoom={(id) => router.push({ pathname: "/room/[id]", params: { id, date } })}
        />
      </View>
    ) : null;
  };

  return (
    <>
      <ScrollView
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
        <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Text variant="display" color="accent" header>
              {tr("rt.title")}
            </Text>
            {semesterName ? <Text variant="smallStrong">{semesterName}</Text> : null}
            <Text variant="small" color="textMuted">
              {deptName}
            </Text>
            <FreshnessLabel />
          </View>
          {/* Download (RT-9) arrives with share-export. */}
          <IconButton
            icon="search"
            label={tr("rt.search")}
            onPress={() => router.push("/search")}
          />
          <IconButton icon="refresh" label={tr("rt.sync")} onPress={() => void sync.refresh()} />
        </View>

        {scheduled?.effective_from ? (
          <Text variant="small" color="warning" style={{ marginTop: -8 }}>
            {fill(tr("rt.scheduled"), {
              v: localDigits(scheduled.label, locale),
              date: shortDate(scheduled.effective_from, locale),
            })}
          </Text>
        ) : null}

        <SegmentedControl<Mode>
          options={[
            { value: "daily", label: tr("rt.daily") },
            { value: "weekly", label: tr("rt.weekly") },
          ]}
          value={mode}
          onChange={setMode}
        />

        <DateStrip
          days={dates.map((d) => ({
            key: d,
            day: localDigits(Number(d.slice(8)), locale),
            weekday: tr(`dayShort.${dayIndexOfDate(d)}` as MessageKey).toUpperCase(),
            label: dateLine(d, locale, dayNames),
          }))}
          selected={date}
          onSelect={setDate}
        />

        {viewing ? (
          <View style={{ gap: 4 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Text variant="small" color="textMuted">
                {tr("rt.showing")}
              </Text>
              <GradientView
                colors={gradientStops("ocean")}
                style={{
                  borderRadius: 999,
                  paddingHorizontal: 10,
                  paddingVertical: 2,
                  flexShrink: 1,
                }}
              >
                <Text variant="smallStrong" rawColor={ON_GRADIENT} numberOfLines={1}>
                  {showing}
                </Text>
              </GradientView>
            </View>
            {own && !isOwn ? (
              <Link href={{ pathname: "/routine", params: { section: "", lab: "" } }}>
                <Text variant="smallStrong" color="accent">
                  {tr("rt.myRoutine")}
                </Text>
              </Link>
            ) : null}
          </View>
        ) : null}

        {body()}
      </ScrollView>

      <ClassSheet
        entry={open?.entry ?? null}
        date={open?.date ?? date}
        local={local}
        locale={locale}
        onClose={() => setOpen(null)}
      />
    </>
  );
}
