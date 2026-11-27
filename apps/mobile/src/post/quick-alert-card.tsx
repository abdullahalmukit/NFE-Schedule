import { useMemo, useState } from "react";
import { Alert, View } from "react-native";
import {
  fill,
  formatTime,
  localDigits,
  localIsoDate,
  localTime,
  QUICK_LATE_MINUTES,
  quickAlertClasses,
  quickCancelRow,
  quickLateNotice,
  t,
  type Locale,
  type MessageKey,
  type RoutineEntry,
} from "@nfe/core";
import { Button, Card, Text, useTheme } from "@nfe/ui/native";
import { supabase } from "../lib/supabase";
import { useNow } from "../lib/use-now";
import type { RoutineLocal } from "../routine/use-routine-data";
import { runSync } from "../sync/runner";

/**
 * N-6 faculty quick alert (FAC-3): each class still to come today with
 * "Cancelled" and "Running 15 min late". One tap, then a confirmation; the
 * server checks the teacher teaches that section (RLS) and notifies students.
 */
export function QuickAlertCard(p: {
  local: RoutineLocal;
  locale: Locale;
  userId: string;
  online: boolean;
}) {
  const theme = useTheme();
  const now = useNow();
  const tr = (key: MessageKey) => t(p.locale, key);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const today = localIsoDate(now);
  const nowTime = localTime(now);
  const teacher = p.local.teaching;
  const data = p.local.data;
  const classes = useMemo(
    () => (data && teacher ? quickAlertClasses(data, teacher, today, nowTime) : []),
    [data, teacher, today, nowTime],
  );
  if (!teacher) return null;

  const n = p.local.names;
  const time = (v: string) => formatTime(v, "file", p.locale);
  const min = localDigits(QUICK_LATE_MINUTES, p.locale);
  const sectionOf = (e: RoutineEntry) =>
    e.labGroupId
      ? `${n.section(e.sectionId)} · ${n.labGroup(e.labGroupId)}`
      : n.section(e.sectionId);

  const send = (e: RoutineEntry, kind: "cancel" | "late") => {
    const vars = {
      course: n.courseCode(e.courseId),
      time: time(e.start),
      section: sectionOf(e),
      min,
    };
    Alert.alert(
      tr("qa.title"),
      fill(tr(kind === "cancel" ? "qa.confirmCancel" : "qa.confirmLate"), vars),
      [
        { text: tr("qa.back"), style: "cancel" },
        {
          text: tr("qa.send"),
          style: kind === "cancel" ? "destructive" : "default",
          onPress: () =>
            void (async () => {
              setBusy(`${e.key}:${kind}`);
              setMessage(null);
              const { error } =
                kind === "cancel"
                  ? await supabase
                      .from("class_exceptions")
                      .insert(quickCancelRow(e, today, p.userId)!)
                  : await supabase
                      .from("notices")
                      .insert(
                        quickLateNotice({ entry: e, date: today, names: n, userId: p.userId }),
                      );
              setBusy(null);
              setMessage(
                error
                  ? { ok: false, text: tr("qa.failed") }
                  : { ok: true, text: fill(tr("qa.sent"), { section: vars.section }) },
              );
              if (!error) void runSync("refresh");
            })(),
        },
      ],
    );
  };

  return (
    <View style={{ gap: 8 }}>
      <Text variant="caption" color="textMuted" header>
        {tr("qa.title").toUpperCase()}
      </Text>
      <Card>
        <View style={{ gap: 12 }}>
          <Text variant="small" color="textMuted">
            {p.online ? tr("qa.help") : tr("qa.offline")}
          </Text>
          {classes.length === 0 ? <Text color="textMuted">{tr("qa.none")}</Text> : null}
          {classes.map((e, i) => (
            <View
              key={e.key}
              style={{
                gap: 8,
                paddingTop: i > 0 ? 12 : 0,
                borderTopWidth: i > 0 ? 1 : 0,
                borderTopColor: theme.color.border,
              }}
            >
              <Text variant="bodyStrong">
                {`${time(e.start)} · ${n.courseCode(e.courseId)} · ${sectionOf(e)}`}
              </Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {quickCancelRow(e, today, p.userId) ? (
                  <Button
                    label={tr("qa.cancel")}
                    variant="secondary"
                    size="medium"
                    flex
                    disabled={!p.online || busy !== null}
                    onPress={() => send(e, "cancel")}
                  />
                ) : null}
                <Button
                  label={fill(tr("qa.late"), { min })}
                  variant="secondary"
                  size="medium"
                  flex
                  disabled={!p.online || busy !== null}
                  onPress={() => send(e, "late")}
                />
              </View>
            </View>
          ))}
          {message ? (
            <Text variant="smallStrong" color={message.ok ? "accent" : "warning"}>
              {message.text}
            </Text>
          ) : null}
        </View>
      </Card>
    </View>
  );
}
