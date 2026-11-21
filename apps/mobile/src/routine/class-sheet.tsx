import { router } from "expo-router";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  formatRange,
  localDigits,
  t,
  type Locale,
  type MessageKey,
  type RoutineEntry,
} from "@nfe/core";
import { Button, Card, Text, useTheme } from "@nfe/ui/native";
import { EventRow } from "../home/event-row";
import { str, type RoutineLocal } from "./use-routine-data";

export interface ClassSheetProps {
  entry: RoutineEntry | null;
  date: string;
  local: RoutineLocal;
  locale: Locale;
  onClose: () => void;
}

/**
 * N-3 class sheet: course details, teacher and room (tap → their week),
 * section (tap → that section's routine) and what was posted for the course.
 * "Mark attended / missed" comes with attendance-notes and "Report wrong
 * information" with issue-reports.
 */
export function ClassSheet({ entry, date, local, locale, onClose }: ClassSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const tr = (key: MessageKey) => t(locale, key);
  const n = local.names;

  const go = (href: string) => {
    onClose();
    router.push(href as never);
  };

  const content = () => {
    if (!entry) return null;
    const course = n.course(entry.courseId);
    const teacher = n.teacher(entry.facultyId);
    const type = str(course?.type);
    const credit = course?.credit;
    const section = n.section(entry.sectionId);
    const posts = local.events
      .filter(
        (e) =>
          e.course_id === entry.courseId &&
          e.section_id === entry.sectionId &&
          (!e.lab_group_id || e.lab_group_id === entry.labGroupId) &&
          e.date >= date,
      )
      .sort((a, b) => a.date.localeCompare(b.date));
    const notices = local.notices.filter(
      (x) =>
        x.course_id === entry.courseId &&
        (!x.section_id || x.section_id === entry.sectionId) &&
        (!x.expires_at || str(x.expires_at) >= new Date().toISOString()),
    );

    const rows: { label: string; value: string; onPress?: () => void }[] = [
      { label: tr("cs.code"), value: n.courseCode(entry.courseId) },
      ...(credit != null && credit !== ""
        ? [{ label: tr("cs.credit"), value: localDigits(String(credit), locale) }]
        : []),
      ...(type ? [{ label: tr("cs.type"), value: tr(`course.type.${type}` as MessageKey) }] : []),
      {
        label: tr("cs.time"),
        value: formatRange(entry.start, entry.end, "file", locale).replace("–", " – "),
      },
      ...(entry.facultyId
        ? [
            {
              label: tr("cs.teacher"),
              value: [str(teacher?.initial), str(teacher?.full_name)].filter(Boolean).join(" · "),
              onPress: () => go(`/week/teacher/${entry.facultyId}`),
            },
          ]
        : []),
      ...(entry.roomId
        ? [
            {
              label: tr("cs.room"),
              value: n.room(entry.roomId),
              onPress: () => go(`/week/room/${entry.roomId}`),
            },
          ]
        : []),
      {
        label: tr("cs.section"),
        value: section,
        onPress: () => go(`/routine?section=${entry.sectionId}&lab=${entry.labGroupId ?? ""}`),
      },
      ...(entry.labGroupId
        ? [{ label: tr("cs.labGroup"), value: n.labGroup(entry.labGroupId) }]
        : []),
      ...(entry.note ? [{ label: tr("cs.note"), value: entry.note }] : []),
    ];

    return (
      <>
        <Text variant="title">{n.courseTitle(entry.courseId)}</Text>
        <Card padding="md">
          {rows.map((r, i) => (
            <Pressable
              key={r.label}
              accessibilityRole={r.onPress ? "link" : undefined}
              onPress={r.onPress}
              disabled={!r.onPress}
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                gap: 16,
                paddingVertical: 12,
                borderTopWidth: i ? 1 : 0,
                borderTopColor: theme.color.border,
              }}
            >
              <Text color="textMuted">{r.label}</Text>
              <Text
                variant="bodyStrong"
                color={r.onPress ? "accent" : undefined}
                style={{ flexShrink: 1, textAlign: "right" }}
              >
                {r.value}
              </Text>
            </Pressable>
          ))}
        </Card>

        <View style={{ gap: 8 }}>
          <Text variant="heading">{tr("cs.posts")}</Text>
          {posts.length || notices.length ? (
            <Card padding="md">
              {posts.map((e) => {
                const [, m, d] = e.date.split("-").map(Number);
                return (
                  <EventRow
                    key={e.id}
                    month={tr(`monthShort.${m}` as MessageKey).toUpperCase()}
                    day={localDigits(String(d).padStart(2, "0"), locale)}
                    title={e.title}
                    meta=""
                    pills={
                      e.in_class_time ? [{ label: tr("home.inClassTime"), tone: "warning" }] : []
                    }
                  />
                );
              })}
              {notices.map((x) => (
                <View key={str(x.id)} style={{ paddingVertical: 12, gap: 4 }}>
                  <Text variant="bodyStrong">{str(x.title)}</Text>
                  <Text variant="small" color="textMuted" numberOfLines={3}>
                    {str(x.body)}
                  </Text>
                </View>
              ))}
            </Card>
          ) : (
            <Text variant="small" color="textMuted">
              {tr("cs.noPosts")}
            </Text>
          )}
        </View>

        <Button
          label={tr("cs.allClasses")}
          variant="secondary"
          onPress={() => go(`/week/course/${entry.courseId}`)}
        />
      </>
    );
  };

  return (
    <Modal visible={Boolean(entry)} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr("cs.close")}
        onPress={onClose}
        style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)" }}
      />
      <View
        style={{
          maxHeight: "85%",
          backgroundColor: theme.color.bg,
          borderTopLeftRadius: theme.radius.sheet,
          borderTopRightRadius: theme.radius.sheet,
        }}
      >
        <View
          style={{
            alignSelf: "center",
            width: 40,
            height: 4,
            borderRadius: 2,
            marginTop: 8,
            backgroundColor: theme.color.border,
          }}
        />
        <ScrollView
          contentContainerStyle={{
            gap: 16,
            padding: theme.layout.screenPadding,
            paddingBottom: insets.bottom + 20,
          }}
        >
          {content()}
        </ScrollView>
      </View>
    </Modal>
  );
}
