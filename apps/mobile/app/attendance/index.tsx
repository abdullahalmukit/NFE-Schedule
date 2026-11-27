import { router } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fill, localDigits, t, type MessageKey } from "@nfe/core";
import { Card, IconButton, Text, useTheme } from "@nfe/ui/native";
import { useAuth } from "../../src/auth/auth-provider";
import { useAttendance } from "../../src/personal/use-attendance";
import { shortDate } from "../../src/routine/dates";

/** Below this share of attended classes the bar turns amber. */
const LOW_PERCENT = 75;

/** N-11 Attendance tracker (ME-2): per-course percentage bars; tap → dated list. */
export default function AttendanceScreen() {
  const auth = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const a = useAttendance();
  const locale = auth.locale;
  const tr = (key: MessageKey) => t(locale, key);
  const n = a.local.names;
  const courses = [...a.courses].sort((x, y) =>
    n.courseCode(x.courseId).localeCompare(n.courseCode(y.courseId), undefined, { numeric: true }),
  );

  const body = () => {
    if (!a.local.loaded) return null;
    if (!a.userId || !a.local.own) {
      return (
        <Card>
          <Text color="textMuted">{tr("at.guest")}</Text>
        </Card>
      );
    }
    if (!courses.length) {
      return (
        <Card>
          <Text color="textMuted">{tr("at.none")}</Text>
        </Card>
      );
    }
    return (
      <View style={{ gap: 12 }}>
        {courses.map((c) => {
          const pct = c.percent;
          const low = pct !== null && pct < LOW_PERCENT;
          return (
            <Pressable
              key={c.courseId}
              accessibilityRole="button"
              onPress={() => router.push(`/attendance/${c.courseId}`)}
              style={({ pressed }) => ({
                gap: 8,
                padding: 16,
                borderRadius: theme.radius.card,
                backgroundColor: pressed ? theme.color.surfaceRaised : theme.color.surface,
              })}
            >
              <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong">{n.courseCode(c.courseId)}</Text>
                  <Text variant="small" color="textMuted" numberOfLines={1}>
                    {n.courseTitle(c.courseId)}
                  </Text>
                </View>
                <Text
                  variant="title"
                  color={pct === null ? "textMuted" : low ? "warning" : "accent"}
                >
                  {pct === null ? "–" : `${localDigits(pct, locale)}%`}
                </Text>
              </View>
              <View
                style={{
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: theme.color.surfaceRaised,
                  overflow: "hidden",
                }}
              >
                <View
                  style={{
                    width: `${pct ?? 0}%`,
                    height: 8,
                    backgroundColor: low ? theme.color.warning : theme.color.accent,
                  }}
                />
              </View>
              <Text variant="small" color="textMuted">
                {[
                  c.attended + c.missed
                    ? fill(tr("at.counts"), {
                        a: localDigits(c.attended, locale),
                        m: localDigits(c.missed, locale),
                      })
                    : tr("at.noMarks"),
                  c.unmarked ? fill(tr("at.unmarked"), { n: localDigits(c.unmarked, locale) }) : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            </Pressable>
          );
        })}
      </View>
    );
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
        <Text variant="heading" header>
          {tr("at.title")}
        </Text>
      </View>
      <View style={{ gap: 4 }}>
        <Text color="textMuted">{tr("at.subtitle")}</Text>
        {a.userId && a.local.own ? (
          <Text variant="small" color="textMuted">
            {fill(tr("at.since"), { date: shortDate(a.from, locale) })}
          </Text>
        ) : null}
      </View>
      {body()}
    </ScrollView>
  );
}
