import { router, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  courseColorIndex,
  courseSections,
  fill,
  formatTime,
  localDigits,
  localIsoDate,
  routineFor,
  t,
  weekDates,
  type MessageKey,
} from "@nfe/core";
import { Card, ClassRow, IconButton, SectionHeader, Text, useTheme } from "@nfe/ui/native";
import { useAuth } from "../../src/auth/auth-provider";
import { CoursePosts } from "../../src/routine/course-posts";
import { shortDate } from "../../src/routine/dates";
import { DetailRows } from "../../src/routine/detail-rows";
import { str, useRoutineData } from "../../src/routine/use-routine-data";
import { useSettings } from "../../src/settings/use-settings";

/**
 * N-5 Course (RT-11, proposal 5.5): title, code, credit, type, the student's
 * sessions this week, teachers by section, and what was posted for the course.
 */
export default function CourseScreen() {
  const auth = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const setting = useSettings();
  const local = useRoutineData();
  const { id } = useLocalSearchParams<{ id: string }>();
  const locale = auth.locale;
  const tr = (key: MessageKey) => t(locale, key);
  const n = local.names;
  const today = localIsoDate(new Date());
  const startDay = setting("week").start_day;
  const own = local.own;

  const course = n.course(id);
  const type = str(course?.type);
  const credit = course?.credit;
  const time = (v: string) => formatTime(v, "file", locale);

  const sessions = useMemo(() => {
    if (!local.data || !own) return [];
    return weekDates(today, startDay).flatMap((date) =>
      routineFor(local.data!, own, date)
        .entries.filter((e) => e.courseId === id)
        .map((entry) => ({ date, entry })),
    );
  }, [local.data, own, id, today, startDay]);

  const sections = useMemo(
    () => (local.data ? courseSections(local.data, id, today, (s) => n.section(s)) : []),
    // `n` follows local.data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [local.data, id, today],
  );

  // Posts are for the student's section of this course: own, or the extra enrolment's.
  const postSection =
    own &&
    (sections.some((s) => s.sectionId === own.sectionId)
      ? { sectionId: own.sectionId, labGroupId: own.labGroupId }
      : (own.extra ?? [])
          .filter((x) => x.course_id === id)
          .map((x) => ({ sectionId: x.section_id, labGroupId: x.lab_group_id }))[0]);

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
        <Text variant="heading">{tr("wk.course")}</Text>
      </View>

      {!course ? (
        local.loaded ? (
          <Card>
            <Text color="textMuted">{tr("course.notFound")}</Text>
          </Card>
        ) : null
      ) : (
        <>
          <Text variant="title" header>
            {n.courseTitle(id)}
          </Text>

          <DetailRows
            rows={[
              { label: tr("cs.code"), value: n.courseCode(id) },
              ...(credit != null && credit !== ""
                ? [{ label: tr("cs.credit"), value: localDigits(String(credit), locale) }]
                : []),
              ...(type
                ? [{ label: tr("cs.type"), value: tr(`course.type.${type}` as MessageKey) }]
                : []),
            ]}
          />

          {own ? (
            <View style={{ gap: 8 }}>
              <SectionHeader title={tr("course.yourWeek")} />
              {sessions.length ? (
                <Card padding="md">
                  {sessions.map(({ date, entry }, i) => (
                    <View
                      key={`${date}-${entry.key}`}
                      style={
                        i ? { borderTopWidth: 1, borderTopColor: theme.color.border } : undefined
                      }
                    >
                      <ClassRow
                        time={time(entry.start)}
                        title={shortDate(date, locale)}
                        meta={[
                          entry.status === "cancelled" ? tr("home.cancelled") : null,
                          n.teacherInitial(entry.facultyId),
                          n.room(entry.roomId),
                          entry.labGroupId ? n.labGroup(entry.labGroupId) : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                        colorIndex={courseColorIndex(n.courseCode(id))}
                        onPress={() =>
                          router.navigate({ pathname: "/routine", params: { date, view: "daily" } })
                        }
                      />
                    </View>
                  ))}
                </Card>
              ) : (
                <Text variant="small" color="textMuted">
                  {tr("course.noneYours")}
                </Text>
              )}
            </View>
          ) : null}

          <View style={{ gap: 8 }}>
            <SectionHeader title={tr("course.sections")} />
            {sections.length ? (
              <Card padding="md">
                {sections.map((s, i) => (
                  <View
                    key={s.sectionId}
                    style={{
                      paddingVertical: 12,
                      gap: 4,
                      borderTopWidth: i ? 1 : 0,
                      borderTopColor: theme.color.border,
                    }}
                  >
                    <View
                      style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}
                    >
                      <Pressable
                        accessibilityRole="link"
                        onPress={() =>
                          router.navigate({
                            pathname: "/routine",
                            params: { section: s.sectionId, lab: "" },
                          })
                        }
                      >
                        <Text variant="bodyStrong" color="accent">
                          {n.section(s.sectionId)}
                        </Text>
                      </Pressable>
                      <Text variant="small" color="textMuted">
                        {fill(tr("course.perWeek"), { n: localDigits(s.classesPerWeek, locale) })}
                      </Text>
                    </View>
                    <View
                      style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 12, rowGap: 4 }}
                    >
                      {s.facultyIds.map((f) => (
                        <Pressable
                          key={f}
                          accessibilityRole="link"
                          onPress={() => router.push(`/teacher/${f}`)}
                        >
                          <Text variant="small" color="accent">
                            {[n.teacherInitial(f), str(n.teacher(f)?.full_name)]
                              .filter(Boolean)
                              .join(" · ")}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ))}
              </Card>
            ) : (
              <Text variant="small" color="textMuted">
                {tr("course.notOffered")}
              </Text>
            )}
          </View>

          {postSection ? (
            <CoursePosts
              local={local}
              locale={locale}
              courseId={id}
              sectionId={postSection.sectionId}
              labGroupId={postSection.labGroupId}
              from={today}
            />
          ) : null}
        </>
      )}
    </ScrollView>
  );
}
