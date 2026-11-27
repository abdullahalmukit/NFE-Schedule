import { router, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  courseColorIndex,
  fill,
  formatTime,
  localDigits,
  localIsoDate,
  previousVersion,
  studentChanges,
  t,
  versionInEffectFor,
  type ClassSlotRow,
  type MessageKey,
  type SlotChange,
} from "@nfe/core";
import { Button, Card, ClassRow, IconButton, SectionHeader, Text, useTheme } from "@nfe/ui/native";
import { useAuth } from "../src/auth/auth-provider";
import { shortDate } from "../src/routine/dates";
import { useRoutineData } from "../src/routine/use-routine-data";
import { useSettings } from "../src/settings/use-settings";

/**
 * N-16 "What changed" (RT-8): the student's own classes in a version against
 * the version before it, grouped by day. `?version=` picks the version
 * (default: the one in effect today). Needs both versions on this phone.
 */
export default function ChangesScreen() {
  const auth = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const setting = useSettings();
  const local = useRoutineData();
  const params = useLocalSearchParams<{ version?: string }>();
  const locale = auth.locale;
  const tr = (key: MessageKey) => t(locale, key);
  const n = local.names;
  const week = setting("week");
  const dayNames = locale === "bn" ? week.day_names_bn : week.day_names_en;

  const current = local.data
    ? (local.versions.find((v) => v.id === params.version) ??
      versionInEffectFor(local.versions, local.data.semesterId, localIsoDate(new Date())))
    : null;
  const previous = current ? previousVersion(local.versions, current) : null;
  const hasPreviousRows = Boolean(
    previous && local.data?.slots.some((s) => s.version_id === previous.id),
  );
  const own = local.own;

  const days = useMemo(
    () =>
      local.data && own && current && previous && hasPreviousRows
        ? studentChanges(local.data, own, previous.id, current.id)
        : [],
    [local.data, own, current, previous, hasPreviousRows],
  );

  const slotsById = useMemo(
    () => new Map((local.data?.timeSlots ?? []).map((s) => [s.id, s])),
    [local.data],
  );
  const startOf = (s: ClassSlotRow) => slotsById.get(s.time_slot_id)?.start_time.slice(0, 5) ?? "";
  const time = (v: string) => (v ? formatTime(v, "file", locale) : "");
  const section = own ? n.section(own.sectionId) : "";

  const describe = (c: SlotChange) => {
    const b = c.before;
    const a = c.after;
    const parts = [tr(`ch.${c.kind}` as MessageKey)];
    if (c.kind === "added" && a) parts.push(n.teacherInitial(a.faculty_id), n.room(a.room_id));
    if ((c.kind === "removed" || c.fields.includes("day") || c.fields.includes("time")) && b) {
      parts.push(
        c.kind === "changed"
          ? fill(tr("ch.timeWas"), { time: time(startOf(b)) })
          : fill(tr("ch.from"), {
              day: tr(`dayShort.${b.day}` as MessageKey),
              time: time(startOf(b)),
            }),
      );
    }
    if (c.fields.includes("faculty") && b)
      parts.push(fill(tr("ch.teacherWas"), { x: n.teacherInitial(b.faculty_id) || "—" }));
    if (c.fields.includes("room") && b)
      parts.push(fill(tr("ch.roomWas"), { x: n.room(b.room_id) || "—" }));
    return parts.filter(Boolean).join(" · ");
  };

  const body = () => {
    if (!local.loaded) return null;
    if (!own) {
      return (
        <Card>
          <Text color="textMuted">{tr("rt.pickSection")}</Text>
        </Card>
      );
    }
    if (!current) {
      return (
        <Card>
          <Text color="textMuted">{tr(local.data ? "rt.noVersion" : "rt.noSemester")}</Text>
        </Card>
      );
    }
    if (!previous || !hasPreviousRows) {
      return (
        <Card>
          <Text color="textMuted">{tr("ch.noPrevious")}</Text>
        </Card>
      );
    }
    if (!days.length) {
      return (
        <Card>
          <Text color="textMuted">{fill(tr("ch.none"), { section })}</Text>
        </Card>
      );
    }
    return days.map((d) => (
      <View key={d.day} style={{ gap: 8 }}>
        <SectionHeader title={dayNames[d.day] ?? ""} />
        <Card padding="md">
          {d.changes.map((c, i) => {
            const s = (c.after ?? c.before)!;
            return (
              <View
                key={`${c.kind}-${s.id}`}
                style={i ? { borderTopWidth: 1, borderTopColor: theme.color.border } : undefined}
              >
                <ClassRow
                  time={time(startOf(s))}
                  title={n.courseTitle(s.course_id)}
                  meta={describe(c)}
                  colorIndex={courseColorIndex(n.courseCode(s.course_id))}
                />
              </View>
            );
          })}
        </Card>
      </View>
    ));
  };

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
      </View>

      <View style={{ gap: 4 }}>
        <Text variant="display" header>
          {tr("ch.title")}
        </Text>
        {current ? (
          <Text color="textMuted">
            {fill(tr("ch.subtitle"), {
              v: localDigits(current.label, locale),
              date: current.effective_from ? shortDate(current.effective_from, locale) : "",
              section,
            })}
          </Text>
        ) : null}
        {previous && hasPreviousRows ? (
          <Text variant="small" color="textMuted">
            {fill(tr("ch.versus"), { v: localDigits(previous.label, locale) })}
          </Text>
        ) : null}
      </View>

      {body()}

      <Button
        label={tr("ch.openRoutine")}
        variant="secondary"
        onPress={() => router.navigate("/routine")}
      />
    </ScrollView>
  );
}
