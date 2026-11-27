import { router } from "expo-router";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  canMark,
  classKeyOf,
  formatRange,
  localDigits,
  localIsoDate,
  marksByClass,
  t,
  type AttendanceRecord,
  type Locale,
  type MessageKey,
  type RoutineEntry,
} from "@nfe/core";
import { Button, Text, useTheme } from "@nfe/ui/native";
import { useAuth } from "../auth/auth-provider";
import { MarkButtons } from "../personal/mark-buttons";
import { setMark } from "../personal/mark";
import { useTables } from "../sync/use-tables";
import { CoursePosts } from "./course-posts";
import { DetailRows, type DetailRow } from "./detail-rows";
import { ReportForm } from "./report-form";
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
 * Room), section (tap → that section's routine), "Mark attended / missed" for
 * the student's own classes that took place (ME-2) and what was posted for the
 * course, and "Report wrong information" (ME-6).
 */
export function ClassSheet({ entry, date, local, locale, onClose }: ClassSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const auth = useAuth();
  const records = useTables(["attendance_records"]);
  const tr = (key: MessageKey) => t(locale, key);
  const n = local.names;
  const userId = auth.stage === "ready" ? (auth.session?.user.id ?? null) : null;
  const markable =
    entry && userId ? canMark(entry, local.own, date, localIsoDate(new Date())) : false;
  const mark =
    entry && markable
      ? (marksByClass((records?.attendance_records ?? []) as unknown as AttendanceRecord[]).get(
          `${classKeyOf(entry)}|${date}`,
        )?.status ?? null)
      : null;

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
        {markable && userId ? (
          <View style={{ gap: 8 }}>
            <Text variant="smallStrong" color="textMuted">
              {tr("cs.attendance")}
            </Text>
            <MarkButtons
              value={mark === "cancelled" ? null : mark}
              locale={locale}
              onChange={(s) => void setMark(userId, entry, date, s)}
            />
            <Text variant="caption" color="textMuted">
              {tr("cs.markHelp")}
            </Text>
          </View>
        ) : null}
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
        {userId ? (
          <ReportForm
            key={`${entry.key}|${date}`}
            entry={entry}
            date={date}
            local={local}
            locale={locale}
            userId={userId}
          />
        ) : null}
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
