import { router, useLocalSearchParams } from "expo-router";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fill, formatTime, localDigits, t, type MessageKey } from "@nfe/core";
import { Card, IconButton, Text, useTheme } from "@nfe/ui/native";
import { useAuth } from "../../src/auth/auth-provider";
import { MarkButtons } from "../../src/personal/mark-buttons";
import { setMark } from "../../src/personal/mark";
import { useAttendance } from "../../src/personal/use-attendance";
import { shortDate } from "../../src/routine/dates";

/** N-11 detail: the course's past classes, newest first, each with Attended / Missed. */
export default function CourseAttendanceScreen() {
  const auth = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { course } = useLocalSearchParams<{ course: string }>();
  const a = useAttendance(course);
  const locale = auth.locale;
  const tr = (key: MessageKey) => t(locale, key);
  const n = a.local.names;
  const total = a.courses[0];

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
        <Text variant="heading" header>
          {tr("at.title")}
        </Text>
      </View>

      <View style={{ gap: 4 }}>
        <Text variant="title" header>
          {n.courseCode(course)}
        </Text>
        <Text color="textMuted">{n.courseTitle(course)}</Text>
        {total ? (
          <Text variant="bodyStrong" color="accent">
            {[
              total.percent === null ? "" : `${localDigits(total.percent, locale)}%`,
              fill(tr("at.counts"), {
                a: localDigits(total.attended, locale),
                m: localDigits(total.missed, locale),
              }),
            ]
              .filter(Boolean)
              .join(" · ")}
          </Text>
        ) : null}
      </View>

      {a.userId && a.past.length ? (
        <View style={{ gap: 12 }}>
          {a.past.map((p) => (
            <Card key={`${p.entry.key}|${p.date}`}>
              <View style={{ gap: 10 }}>
                <Text variant="bodyStrong">
                  {shortDate(p.date, locale)} · {formatTime(p.entry.start, "file", locale)}
                </Text>
                <MarkButtons
                  value={p.mark}
                  locale={locale}
                  onChange={(s) => void setMark(a.userId!, p.entry, p.date, s)}
                />
              </View>
            </Card>
          ))}
        </View>
      ) : (
        <Card>
          <Text color="textMuted">{tr(a.userId ? "at.none" : "at.guest")}</Text>
        </Card>
      )}
    </ScrollView>
  );
}
