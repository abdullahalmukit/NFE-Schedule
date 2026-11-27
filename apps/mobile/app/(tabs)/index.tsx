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
  type MessageKey,
  type RoutineEntry,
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
import { useNotifications } from "../../src/notifications/notifications-provider";
import { dateLine } from "../../src/routine/dates";
import { str, useRoutineData } from "../../src/routine/use-routine-data";
import { useSettings } from "../../src/settings/use-settings";
import { kvGet, kvSet } from "../../src/sync/db";
import { FreshnessLabel } from "../../src/sync/freshness-label";
import { useSync } from "../../src/sync/sync-provider";

/** Closed version banner (RT-8), kept on the phone. */
const BANNER_KV = "home.version_banner_closed";

/** Home (mockup 2, HOME-1): greeting, today, next class, day list, exams, deadlines, version banner. */
export default function HomeScreen() {
  const auth = useAuth();
  const notifications = useNotifications();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sync = useSync();
  const setting = useSettings();
  const local = useRoutineData();
  const now = useNow();
  const locale = auth.locale;
  const tr = (key: MessageKey) => t(locale, key);
  const names = local.names;

  const [closedBanner, setClosedBanner] = useState<string | null>(null);
  useEffect(() => {
    void kvGet(BANNER_KV).then(setClosedBanner);
  }, []);

  const profile = auth.profile;
  const today = localIsoDate(now);
  const week = setting("week");
  const dayNames = locale === "bn" ? week.day_names_bn : week.day_names_en;
  const dept = setting("department").code;
  const semester = local.semester;
  const own = local.own;
  // FAC-3: a faculty account sees its own teaching classes.
  const viewer = local.viewer;
  const teaching = viewer?.teacher ?? null;

  const myClass = own
    ? [
        names.section(own.sectionId),
        own.labGroupId ? fill(tr("onb.labShort"), { g: names.labGroup(own.labGroupId) }) : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : teaching
      ? `${tr("home.teaching")} · ${names.teacherInitial(teaching.facultyId)}`
      : null;

  const view = useMemo(
    () =>
      local.data && viewer
        ? homeView(local.data, viewer, local.events, today, localTime(now))
        : null,
    [local.data, local.events, viewer, today, now],
  );

  const banner = local.data
    ? versionBanner(
        local.versions,
        local.data.semesterId,
        today,
        now.getTime(),
        setting("changed_badge_days"),
        closedBanner,
      )
    : null;

  const courseTitle = (id: string | null) => names.courseTitle(id);
  const roomLabel = (id: string | null) => names.room(id);
  const time = (v: string) => formatTime(v, "file", locale);
  const entryMeta = (e: RoutineEntry) =>
    [
      e.status === "cancelled" ? tr("home.cancelled") : null,
      names.courseCode(e.courseId),
      teaching ? names.section(e.sectionId) : names.teacherInitial(e.facultyId),
      roomLabel(e.roomId),
    ]
      .filter(Boolean)
      .join(" · ");

  /** RT-8: the banner opens "What changed" and is not shown again for that version. */
  const openChanges = (id: string) => {
    setClosedBanner(id);
    void kvSet(BANNER_KV, id);
    router.push({ pathname: "/changes", params: { version: id } });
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
      const course = names.course(n.entry.courseId);
      const type = str(course?.type);
      return (
        <NextClassCard
          key="next_class"
          caption={`${tr("home.nextClass")} · ${when}`}
          title={courseTitle(n.entry.courseId)}
          subtitle={[
            str(course?.code),
            type ? tr(`course.type.${type}` as MessageKey) : null,
            teaching ? names.section(n.entry.sectionId) : null,
          ]
            .filter(Boolean)
            .join(" · ")}
          time={`${time(n.entry.start)} – ${time(n.entry.end)}`}
          initial={names.teacherInitial(n.entry.facultyId)}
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
            onAction={() =>
              router.navigate({ pathname: "/routine", params: { view: "weekly", date: list.date } })
            }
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
                  colorIndex={courseColorIndex(names.courseCode(e.courseId))}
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
      if (!banner || !myClass || teaching) return null;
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
          onPress={() => openChanges(banner.id)}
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
            const code = names.courseCode(e.course_id);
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
        <IconButton
          icon="bell"
          label={tr("home.notifications")}
          dot={notifications.unread > 0}
          onPress={() => router.push("/notifications")}
        />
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
