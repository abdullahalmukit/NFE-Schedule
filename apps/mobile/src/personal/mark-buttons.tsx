import { View } from "react-native";
import { t, type AttendanceStatus, type Locale } from "@nfe/core";
import { ChoiceChip } from "@nfe/ui/native";

/** Attended / Missed; tapping the chosen one again clears the mark. */
export function MarkButtons(p: {
  value: AttendanceStatus | null;
  locale: Locale;
  onChange: (status: AttendanceStatus | null) => void;
}) {
  const pick = (s: AttendanceStatus) => p.onChange(p.value === s ? null : s);
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      <ChoiceChip
        wide
        label={t(p.locale, "cs.attended")}
        selected={p.value === "attended"}
        onPress={() => pick("attended")}
      />
      <ChoiceChip
        wide
        label={t(p.locale, "cs.missed")}
        selected={p.value === "missed"}
        onPress={() => pick("missed")}
      />
    </View>
  );
}
