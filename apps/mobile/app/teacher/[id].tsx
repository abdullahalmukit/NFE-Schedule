import { router, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { Linking, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  emailLink,
  fill,
  formatTime,
  isStudentSlot,
  localDigits,
  localIsoDate,
  phoneLink,
  t,
  teachesStudent,
  weekClassesOf,
  type MessageKey,
} from "@nfe/core";
import {
  Card,
  IconButton,
  SectionHeader,
  TeacherHeader,
  TeachesYouCard,
  Text,
  WeekScheduleRow,
  useTheme,
} from "@nfe/ui/native";
import { useAuth } from "../../src/auth/auth-provider";
import { DetailRows } from "../../src/routine/detail-rows";
import { facultyPhotoUrl, str, useRoutineData } from "../../src/routine/use-routine-data";
import { useSettings } from "../../src/settings/use-settings";

/**
 * Screen 4 Teacher (FAC-1): photo or initial, name, designation, department,
 * Call / Email (only what the teacher's contact visibility shows), office room,
 * consultation hours, "Teaches you" and this week's classes by day.
 */
export default function TeacherScreen() {
  const auth = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const setting = useSettings();
  const local = useRoutineData();
  const { id } = useLocalSearchParams<{ id: string }>();
  const locale = auth.locale;
  const tr = (key: MessageKey) => t(locale, key);
  const n = local.names;
  const week = setting("week");
  const dayNames = locale === "bn" ? week.day_names_bn : week.day_names_en;
  const today = localIsoDate(new Date());

  const row = n.teacher(id);
  const classes = useMemo(
    () => (local.data ? weekClassesOf(local.data, "teacher", id, today) : []),
    [local.data, id, today],
  );
  const mine = useMemo(
    () => (local.data && local.own ? teachesStudent(local.data, local.own, id, today) : []),
    [local.data, local.own, id, today],
  );
  const total = classes.reduce((s, d) => s + d.items.length, 0);
  const time = (v: string) => formatTime(v, "file", locale);

  const tel = phoneLink(str(row?.phone));
  const mail = emailLink(str(row?.email));
  const info = [
    ...(str(row?.office_room)
      ? [{ label: tr("teacher.office"), value: str(row?.office_room) }]
      : []),
    ...(str(row?.consultation_hours)
      ? [{ label: tr("teacher.consult"), value: str(row?.consultation_hours) }]
      : []),
  ];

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
        <Text variant="heading">{tr("wk.teacher")}</Text>
      </View>

      {!row ? (
        local.loaded ? (
          <Card>
            <Text color="textMuted">{tr("teacher.notFound")}</Text>
          </Card>
        ) : null
      ) : (
        <>
          <TeacherHeader
            initial={str(row.initial)}
            name={str(row.full_name) || str(row.initial)}
            designation={str(row.designation)}
            department={
              row.is_guest === true
                ? [n.department(str(row.department)), tr("dir.guest")].filter(Boolean).join(" · ")
                : n.department(str(row.department))
            }
            imageUrl={facultyPhotoUrl(row)}
            callLabel={tel ? tr("teacher.call") : undefined}
            emailLabel={mail ? tr("teacher.email") : undefined}
            onCall={tel ? () => void Linking.openURL(tel) : undefined}
            onEmail={mail ? () => void Linking.openURL(mail) : undefined}
          />

          <DetailRows rows={info} />

          {mine.map(({ day, item }) => (
            <TeachesYouCard
              key={item.slot.id}
              caption={tr("teacher.teachesYou").toUpperCase()}
              title={[
                n.courseCode(item.slot.course_id),
                item.slot.lab_group_id
                  ? fill(tr("teacher.labGroup"), { g: n.labGroup(item.slot.lab_group_id) })
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")}
              detail={[
                `${dayNames[day] ?? ""} ${time(item.start)} – ${time(item.end)}`,
                n.room(item.slot.room_id),
              ]
                .filter(Boolean)
                .join(" · ")}
            />
          ))}

          <View style={{ gap: 8 }}>
            <SectionHeader
              title={tr("wk.thisWeek")}
              meta={fill(tr("wk.count"), { n: localDigits(total, locale) })}
            />
            {classes.length ? (
              <View>
                {classes.map((d, i) => (
                  <WeekScheduleRow
                    key={d.day}
                    day={tr(`dayShort.${d.day}` as MessageKey)}
                    items={d.items.map((it) => ({
                      time: time(it.start),
                      label: n.slotGroup(it.slot),
                      highlight: local.own ? isStudentSlot(it.slot, local.own) : false,
                    }))}
                    last={i === classes.length - 1}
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
