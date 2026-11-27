import { useState } from "react";
import { Alert, Linking, View } from "react-native";
import {
  featureOn,
  fill,
  GOOGLE_CALENDAR_IMPORT_URL,
  shortDate,
  t,
  type Locale,
  type MessageKey,
} from "@nfe/core";
import { Button, Card, Text } from "@nfe/ui/native";
import { useRoutineData } from "../routine/use-routine-data";
import { exportCalendar, exportRange } from "./export-calendar";

/** N-14 calendar export (ME-4): .ics through the share sheet, and Google Calendar's import page. */
export function CalendarExportCard(p: { locale: Locale }) {
  const local = useRoutineData();
  const [busy, setBusy] = useState(false);
  const tr = (key: MessageKey) => t(p.locale, key);
  if (!featureOn(local.flags, "calendar_export")) return null;

  const own = local.viewer;
  const n = local.names;
  const classLabel = own?.teacher
    ? n.teacherInitial(own.teacher.facultyId)
    : own
      ? [n.section(own.sectionId), own.labGroupId ? n.labGroup(own.labGroupId) : null]
          .filter(Boolean)
          .join(" · ")
      : "";
  const range = exportRange(local);

  const share = async () => {
    setBusy(true);
    try {
      const result = await exportCalendar(local, p.locale, classLabel);
      if (result === "shared") return;
      const key: MessageKey =
        result === "noClass" ? "ics.noClass" : result === "none" ? "ics.none" : "ics.failed";
      Alert.alert(tr("ics.export"), tr(key));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 8 }}>
      <Text variant="caption" color="textMuted" header>
        {tr("st.calendar").toUpperCase()}
      </Text>
      <Card>
        <View style={{ gap: 12 }}>
          <Text variant="small" color="textMuted">
            {own
              ? fill(tr("ics.exportHelp"), { date: shortDate(range.until, p.locale) })
              : tr("ics.noClass")}
          </Text>
          <Button
            label={tr("ics.share")}
            icon="download"
            disabled={busy || !own}
            onPress={() => void share()}
          />
          <Button
            label={tr("ics.google")}
            variant="secondary"
            onPress={() => void Linking.openURL(GOOGLE_CALENDAR_IMPORT_URL)}
          />
          <Text variant="caption" color="textMuted">
            {tr("ics.googleHelp")}
          </Text>
        </View>
      </Card>
    </View>
  );
}
