import { useCallback, useEffect, useState } from "react";
import { reminderChoices, reminderMinutes } from "@nfe/core";
import { useSettings } from "../settings/use-settings";
import { allowReminders, readReminderChoice, saveReminderChoice } from "./schedule";

/** NT-4: the reminder minutes in use on this phone (0 = off) and the admin's choices. */
export function useReminderChoice() {
  const setting = useSettings()("reminders");
  const [saved, setSaved] = useState<string | null | undefined>(undefined);
  const [denied, setDenied] = useState(false);

  useEffect(() => {
    void readReminderChoice().then(setSaved);
  }, []);

  const choose = useCallback(async (minutes: number) => {
    if (minutes > 0 && !(await allowReminders())) {
      setDenied(true);
      return;
    }
    setDenied(false);
    setSaved(minutes > 0 ? String(minutes) : "off");
    await saveReminderChoice(minutes);
  }, []);

  return {
    loaded: saved !== undefined,
    minutes: reminderMinutes(saved ?? null, setting),
    choices: reminderChoices(setting),
    denied,
    choose,
  };
}
