import { View } from "react-native";
import { fill, localDigits, t, type Locale, type MessageKey } from "@nfe/core";
import { ChoiceChip, Text } from "@nfe/ui/native";
import { useReminderChoice } from "./use-reminder-choice";

/** N-14 class reminders (NT-4): Off or the admin's minutes, saved on this phone. */
export function ReminderPicker(p: { locale: Locale; hasClass: boolean }) {
  const tr = (key: MessageKey) => t(p.locale, key);
  const r = useReminderChoice();
  return (
    <View style={{ gap: 8 }}>
      <Text variant="caption" color="textMuted" header>
        {tr("st.reminders").toUpperCase()}
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {r.choices.map((m) => (
          <ChoiceChip
            key={m}
            label={
              m === 0 ? tr("rem.off") : fill(tr("rem.minutes"), { n: localDigits(m, p.locale) })
            }
            selected={r.loaded && r.minutes === m}
            onPress={() => void r.choose(m)}
          />
        ))}
      </View>
      <Text variant="small" color={r.denied ? "warning" : "textMuted"}>
        {r.denied ? tr("rem.permission") : p.hasClass ? tr("rem.help") : tr("rem.noClass")}
      </Text>
    </View>
  );
}
