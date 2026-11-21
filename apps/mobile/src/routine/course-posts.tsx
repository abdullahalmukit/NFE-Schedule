import { View } from "react-native";
import { localDigits, t, type Locale, type MessageKey } from "@nfe/core";
import { Card, Text } from "@nfe/ui/native";
import { EventRow } from "../home/event-row";
import { str, type RoutineLocal } from "./use-routine-data";

export interface CoursePostsProps {
  local: RoutineLocal;
  locale: Locale;
  courseId: string;
  sectionId: string;
  labGroupId: string | null;
  /** Show exams and deadlines from this date on. */
  from: string;
}

/** Exams, deadlines and notices posted for a course in one section (N-3, N-5). */
export function CoursePosts(p: CoursePostsProps) {
  const tr = (key: MessageKey) => t(p.locale, key);
  const events = p.local.events
    .filter(
      (e) =>
        e.course_id === p.courseId &&
        e.section_id === p.sectionId &&
        (!e.lab_group_id || e.lab_group_id === p.labGroupId) &&
        e.date >= p.from,
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  const now = new Date().toISOString();
  const notices = p.local.notices.filter(
    (x) =>
      x.course_id === p.courseId &&
      (!x.section_id || x.section_id === p.sectionId) &&
      (!x.lab_group_id || x.lab_group_id === p.labGroupId) &&
      (!x.expires_at || str(x.expires_at) >= now),
  );

  return (
    <View style={{ gap: 8 }}>
      <Text variant="heading">{tr("cs.posts")}</Text>
      {events.length || notices.length ? (
        <Card padding="md">
          {events.map((e) => {
            const [, m, d] = e.date.split("-").map(Number);
            return (
              <EventRow
                key={e.id}
                month={tr(`monthShort.${m}` as MessageKey).toUpperCase()}
                day={localDigits(String(d).padStart(2, "0"), p.locale)}
                title={e.title}
                meta=""
                pills={e.in_class_time ? [{ label: tr("home.inClassTime"), tone: "warning" }] : []}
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
  );
}
