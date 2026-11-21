import { router } from "expo-router";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  courseColorIndex,
  dayIndexOfDate,
  fill,
  formatTime,
  homeView,
  localDigits,
  localIsoDate,
  localTime,
  t,
  versionBanner,
  type AcademicEventRow,
  type ClassSlotRow,
  type ExceptionRow,
  type CalendarDayRow,
  type Locale,
  type MessageKey,
  type RoutineEntry,
  type TimeSlotRow,
  type VersionRowLite,
} from "@nfe/core";
import {
  Avatar,
  Button,
  Card,
  ClassRow,
  IconButton,
  InfoBanner,
  NextClassCard,
  SectionHeader,
  Text,
  useTheme,
} from "@nfe/ui/native";
import { useAuth } from "../../src/auth/auth-provider";
import { EventRow } from "../../src/home/event-row";
import { useNow } from "../../src/lib/use-now";
import { useSettings } from "../../src/settings/use-settings";
import { kvGet, kvSet } from "../../src/sync/db";
import { FreshnessLabel } from "../../src/sync/freshness-label";
import { useSync } from "../../src/sync/sync-provider";
import { useTables } from "../../src/sync/use-tables";

const TABLES = [
  "semesters",
  "time_slots",
  "routine_versions",
  "class_slots",
  "class_exceptions",
  "calendar_days",
  "extra_enrolments",
  "academic_events",
  "courses",
  "faculty_directory",
  "rooms",
  "buildings",
  "batches",
  "sections",
  "lab_groups",
] as const;

/** Closed version banner (RT-8), kept on the phone. */
const BANNER_KV = "home.version_banner_closed";

type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : "");
const live = (rows: Row[] | undefined) => (rows ?? []).filter((r) => !r.deleted_at);
const byId = (rows: Row[] | undefined) => new Map(live(rows).map((r) => [str(r.id), r]));

/** "Saturday, 7 November" with the admin's day names. */
function dateLine(iso: string, locale: Locale, dayNames: readonly string[]): string {
  const [, m, d] = iso.split("-").map(Number);
  return fill(t(locale, "home.dateLine"), {
    day: dayNames[dayIndexOfDate(iso)] ?? "",
    date: localDigits(d!, locale),
    month: t(locale, `month.${m}` as MessageKey),
  });
}

/** Home (mockup 2, HOME-1): greeting, today, next class, day list, exams, deadlines, version banner. */
export default function HomeScreen() {
  const auth = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sync = useSync();
  const setting = useSettings();
  const local = useTables(TABLES);
  const now = useNow();
  const locale = auth.locale;
  const tr = (key: MessageKey) => t(locale, key);

  const [closedBanner, setClosedBanner] = useState<string | null>(null);
  useEffect(() => {
    void kvGet(BANNER_KV).then(setClosedBanner);
  }, []);

  const profile = auth.profile;
  const today = localIsoDate(now);
  const week = setting("week");
  const dayNames = locale === "bn" ? week.day_names_bn : week.day_names_en;
  const dept = setting("department").code;

  const maps = useMemo(
    () => ({
      courses: byId(local?.courses),
      faculty: byId(local?.faculty_directory),
      rooms: byId(local?.rooms),
      buildings: byId(local?.buildings),
      batches: byId(local?.batches),
      sections: byId(local?.sections),
      labs: byId(local?.lab_groups),
    }),
    [local],
  );
  const semester = live(local?.semesters).find((s) => s.is_active === true);
  const semesterId = str(semester?.id);

  const sectionId = auth.stage === "ready" ? profile?.section_id : null;
  const myClass = sectionId
    ? [
        `${str(maps.batches.get(profile?.batch_id ?? "")?.code)}-${str(maps.sections.get(sectionId)?.name)}`,
        profile?.lab_group_id
          ? fill(tr("onb.labShort"), { g: str(maps.labs.get(profile.lab_group_id)?.name) })
          : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : null;

  const view = useMemo(() => {
    if (!local || !sectionId || !semesterId) return null;
    const data = {
      semesterId,
      versions: live(local.routine_versions) as unknown as VersionRowLite[],
      slots: live(local.class_slots) as unknown as ClassSlotRow[],
      timeSlots: live(local.time_slots).filter(
        (s) => s.semester_id === semesterId,
      ) as unknown as TimeSlotRow[],
      exceptions: live(local.class_exceptions) as unknown as ExceptionRow[],
      calendar: live(local.calendar_days) as unknown as CalendarDayRow[],
      workingDays: week.working_days,
    };
    const student = {
      batchId: profile?.batch_id ?? null,
      sectionId,
      labGroupId: profile?.lab_group_id ?? null,
      extra: live(local.extra_enrolments).map((e) => ({
        course_id: str(e.course_id),
        section_id: str(e.section_id),
        lab_group_id: e.lab_group_id ? str(e.lab_group_id) : null,
      })),
    };
    return homeView(
      data,
      student,
      live(local.academic_events) as unknown as AcademicEventRow[],
      today,
      localTime(now),
    );
  }, [local, sectionId, semesterId, profile, today, now, week.working_days]);

  const banner =
    local && semesterId
      ? versionBanner(
          live(local.routine_versions) as unknown as (VersionRowLite & { label: string })[],
          semesterId,
          today,
          now.getTime(),
          setting("changed_badge_days"),
          closedBanner,
        )
      : null;

  const courseTitle = (id: string | null) => {
    const c = id ? maps.courses.get(id) : undefined;
    return str(locale === "bn" && c?.title_bn ? c.title_bn : c?.title) || str(c?.code);
  };
  const roomLabel = (id: string | null) => {
    const r = id ? maps.rooms.get(id) : undefined;
    return r ? `${str(maps.buildings.get(str(r.building_id))?.code)}: ${str(r.number)}` : "";
  };
  const time = (v: string) => formatTime(v, "file", locale);
  const entryMeta = (e: RoutineEntry) =>
    [
      e.status === "cancelled" ? tr("home.cancelled") : null,
      str(maps.courses.get(e.courseId)?.code),
      str(maps.faculty.get(e.facultyId ?? "")?.initial),
      roomLabel(e.roomId),
    ]
      .filter(Boolean)
      .join(" · ");

  const closeBanner = (id: string) => {
    setClosedBanner(id);
    void kvSet(BANNER_KV, id);
  };

  const cards: Record<string, () => ReactNode> = {
    next_class: () => {
      if (!view) return null;
      const n = view.next;
      if (!n) {
        return (
          <Card key="next_class">
            <Text color="textMuted">{tr("home.noUpcoming")}</Text>
          </Card>
        );
      }
      const when =
        n.when === "later"
          ? (dayNames[dayIndexOfDate(n.date)] ?? "")
          : tr(`home.when.${n.when}` as MessageKey);
      const course = maps.courses.get(n.entry.courseId);
      const type = str(course?.type);
      return (
        <NextClassCard
          key="next_class"
          caption={`${tr("home.nextClass")} · ${when}`}
          title={courseTitle(n.entry.courseId)}
          subtitle={[str(course?.code), type ? tr(`course.type.${type}` as MessageKey) : null]
            .filter(Boolean)
            .join(" · ")}
          time={`${time(n.entry.start)} – ${time(n.entry.end)}`}
          initial={str(maps.faculty.get(n.entry.facultyId ?? "")?.initial)}
          room={roomLabel(n.entry.roomId)}
        />
      );
    },
    today: () => {
      const list = view?.list;
      if (!list || !list.entries.length) return null;
      return (
        <View key="today" style={{ gap: 12 }}>
          <SectionHeader
            title={dateLine(list.date, locale, dayNames)}
            actionLabel={tr("home.fullWeek")}
            onAction={() => router.push("/routine")}
          />
          <Card padding="md">
            {list.entries.map((e, i) => (
              <View
                key={e.key}
                style={
                  i > 0 ? { borderTopWidth: 1, borderTopColor: theme.color.border } : undefined
                }
              >
                <ClassRow
                  time={time(e.start)}
                  title={courseTitle(e.courseId)}
                  meta={entryMeta(e)}
                  colorIndex={courseColorIndex(str(maps.courses.get(e.courseId)?.code))}
                />
              </View>
            ))}
          </Card>
        </View>
      );
    },
    exams: () => events("exams", view?.exams ?? []),
    deadlines: () => events("deadlines", view?.deadlines ?? []),
    version_banner: () => {
      if (!banner || !myClass) return null;
      return (
        <InfoBanner
          key="version_banner"
          icon="refresh"
          variant="outlined"
          title={fill(tr("home.versionLive"), { v: localDigits(str(banner.label), locale) })}
          body={fill(tr("home.versionBody"), {
            semester: str(semester?.name),
            section: myClass.split(" · ")[0]!,
          })}
          // The "what changed" screen (N-16) comes with student-routine; until then a tap closes it.
          onPress={() => closeBanner(banner.id)}
        />
      );
    },
  };

  function events(kind: "exams" | "deadlines", rows: AcademicEventRow[]) {
    if (!rows.length) return null;
    return (
      <View key={kind} style={{ gap: 12 }}>
        <SectionHeader title={tr(`card.${kind}`)} />
        <Card padding="md">
          {rows.map((e, i) => {
            const [, m, d] = e.date.split("-").map(Number);
            const code = e.course_id ? str(maps.courses.get(e.course_id)?.code) : "";
            const pills: { label: string; tone?: "warning" | "neutral" }[] = [];
            if (e.in_class_time) pills.push({ label: tr("home.inClassTime"), tone: "warning" });
            else if (e.start_time) pills.push({ label: time(e.start_time) });
            if (e.room_id) pills.push({ label: roomLabel(e.room_id) });
            return (
              <View
                key={e.id}
                style={
                  i > 0 ? { borderTopWidth: 1, borderTopColor: theme.color.border } : undefined
                }
              >
                <EventRow
                  month={tr(`monthShort.${m}` as MessageKey).toUpperCase()}
                  day={localDigits(String(d).padStart(2, "0"), locale)}
                  title={e.title}
                  meta={[code, e.course_id ? courseTitle(e.course_id) : ""]
                    .filter(Boolean)
                    .join(" · ")}
                  pills={pills}
                />
              </View>
            );
          })}
        </Card>
      </View>
    );
  }

  const off = view?.today.off;
  const headline = view?.hasClassesToday
    ? tr("home.today")
    : (off?.title ?? tr("home.noClassesToday"));
  const name =
    profile?.full_name || (auth.stage === "guest" ? tr("home.guestName") : (profile?.email ?? ""));
  const subtitle = [dept, myClass].filter(Boolean).join(" · ");

  return (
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
        gap: 24,
        padding: theme.layout.screenPadding,
        paddingTop: insets.top + 16,
        paddingBottom: 24,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Avatar size={48} label={name} />
        <View style={{ flex: 1 }}>
          <Text variant="heading" numberOfLines={1}>
            {name}
          </Text>
          {subtitle ? (
            <Text variant="small" color="textMuted" numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {/* Unread dot and the notifications list (N-13) arrive with push-notifications. */}
        <IconButton icon="bell" label={tr("home.notifications")} />
      </View>

      <View style={{ gap: 4 }}>
        <Text color="textMuted">{dateLine(today, locale, dayNames)}</Text>
        {view ? (
          <Text variant="display" header>
            {headline}
          </Text>
        ) : null}
        <FreshnessLabel />
      </View>

      {auth.stage === "pending" ? (
        <InfoBanner
          icon="alert"
          tone="warning"
          title={tr("home.pending")}
          onPress={() => auth.setBrowsingWhilePending(false)}
        />
      ) : null}

      {auth.stage === "ready" && profile?.awaiting_routine && !profile.section_id ? (
        <InfoBanner
          icon="alert"
          tone="warning"
          title={tr("onb.waiting")}
          body={tr("onb.waitingBody")}
          onPress={() => router.push("/choose-class")}
        />
      ) : null}

      {view ? setting("home.cards").map((card) => cards[card]?.()) : null}

      {auth.stage === "guest" ? (
        <View style={{ gap: 12 }}>
          <Text variant="small" color="textMuted">
            {tr("home.guest")}
          </Text>
          <Button label={tr("home.signIn")} onPress={() => void auth.leaveGuest()} />
        </View>
      ) : null}
    </ScrollView>
  );
}
