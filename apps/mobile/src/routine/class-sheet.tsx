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
import { Button, Text, useTheme } from "@nfe/ui/native";
import { CoursePosts } from "./course-posts";
import { DetailRows, type DetailRow } from "./detail-rows";
import { str, type RoutineLocal } from "./use-routine-data";

export interface ClassSheetProps {
  entry: RoutineEntry | null;
  date: string;
  local: RoutineLocal;
  locale: Locale;
  onClose: () => void;
}

/**
 * N-3 class sheet: course details, teacher (tap → Teacher), room (tap → N-9
 * Room), section (tap → that section's routine) and what was posted for the course.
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

    const rows: DetailRow[] = [
      {
        label: tr("cs.code"),
        value: n.courseCode(entry.courseId),
        onPress: () => go(`/course/${entry.courseId}`),
      },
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
              onPress: () => go(`/teacher/${entry.facultyId}`),
            },
          ]
        : []),
      ...(entry.roomId
        ? [
            {
              label: tr("cs.room"),
              value: n.room(entry.roomId),
              onPress: () => go(`/room/${entry.roomId}?date=${date}`),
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
        <DetailRows rows={rows} />
        <CoursePosts
          local={local}
          locale={locale}
          courseId={entry.courseId}
          sectionId={entry.sectionId}
          labGroupId={entry.labGroupId}
          from={date}
        />

        <Button
          label={tr("cs.allClasses")}
          variant="secondary"
          onPress={() => go(`/course/${entry.courseId}`)}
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
