import { router, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  fill,
  formatTime,
  isStudentSlot,
  localDigits,
  localIsoDate,
  t,
  weekClassesOf,
  type MessageKey,
  type SearchKind,
} from "@nfe/core";
import { Card, IconButton, SectionHeader, Text, WeekScheduleRow, useTheme } from "@nfe/ui/native";
import { useAuth } from "../../../src/auth/auth-provider";
import { str, useRoutineData } from "../../../src/routine/use-routine-data";

const KINDS: readonly SearchKind[] = ["teacher", "course", "room", "section"];

/**
 * The weekly classes of a teacher, course, room or section (RT-11 taps and
 * search results), drawn like "This week" on mockup 4; the student's own
 * classes are highlighted. The full Teacher (4), Course (N-5) and Room (N-9)
 * screens replace this in faculty-directory and empty-rooms.
 */
export default function WeekOfScreen() {
  const auth = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const local = useRoutineData();
  const params = useLocalSearchParams<{ kind: string; id: string }>();
  const kind = (KINDS as readonly string[]).includes(params.kind)
    ? (params.kind as SearchKind)
    : "course";
  const id = params.id;
  const locale = auth.locale;
  const tr = (key: MessageKey) => t(locale, key);
  const n = local.names;

  const week = useMemo(
    () => (local.data ? weekClassesOf(local.data, kind, id, localIsoDate(new Date())) : []),
    [local.data, kind, id],
  );
  const total = week.reduce((s, d) => s + d.items.length, 0);

  const teacher = kind === "teacher" ? n.teacher(id) : undefined;
  const course = kind === "course" ? n.course(id) : undefined;
  const title =
    kind === "teacher"
      ? str(teacher?.full_name) || str(teacher?.initial)
      : kind === "course"
        ? n.courseTitle(id)
        : kind === "room"
          ? n.room(id)
          : n.section(id);
  const detail =
    kind === "teacher"
      ? [str(teacher?.initial), str(teacher?.designation), str(teacher?.department)]
          .filter(Boolean)
          .join(" · ")
      : kind === "course"
        ? [
            str(course?.code),
            course?.credit != null
              ? `${tr("cs.credit")} ${localDigits(String(course.credit), locale)}`
              : "",
          ]
            .filter(Boolean)
            .join(" · ")
        : "";

  const labelOf = (slot: (typeof week)[number]["items"][number]["slot"]) => {
    if (kind === "section") return n.courseCode(slot.course_id);
    if (!slot.lab_group_id) return n.section(slot.section_id);
    const batch = n.section(slot.section_id).split("-")[0];
    return `${batch}-${n.labGroup(slot.lab_group_id)}`;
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
        <Text variant="heading">{tr(`wk.${kind}` as MessageKey)}</Text>
      </View>

      <View style={{ gap: 4 }}>
        <Text variant="title" header>
          {title}
        </Text>
        {detail ? <Text color="textMuted">{detail}</Text> : null}
      </View>

      <View style={{ gap: 8 }}>
        <SectionHeader
          title={tr("wk.thisWeek")}
          meta={fill(tr("wk.count"), { n: localDigits(total, locale) })}
        />
        {week.length ? (
          <View>
            {week.map((d, i) => (
              <WeekScheduleRow
                key={d.day}
                day={tr(`dayShort.${d.day}` as MessageKey)}
                items={d.items.map((it) => ({
                  time: formatTime(it.start, "file", locale),
                  label: labelOf(it.slot),
                  highlight: local.own ? isStudentSlot(it.slot, local.own) : false,
                }))}
                last={i === week.length - 1}
              />
            ))}
          </View>
        ) : (
          <Card>
            <Text color="textMuted">{tr("wk.none")}</Text>
          </Card>
        )}
      </View>
    </ScrollView>
  );
}
