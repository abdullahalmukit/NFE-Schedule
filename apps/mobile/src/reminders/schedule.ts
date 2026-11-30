/**
 * NT-4 class reminders (docs/SYNC_AND_OFFLINE.md): after every successful
 * pull, in the foreground or the background task, and when the user changes
 * the choice, cancel this app's reminders and schedule the next 7 days from
 * the computed routine. Everything is local, so reminders also fire offline.
 *
 * On Android builds with the class-alerts module the reminder is the app's own
 * card ("upcoming" with a countdown, then live with a progress bar until the
 * class ends); elsewhere it is a plain notification. "Off" turns both off.
 */
import * as Linking from "expo-linking";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import {
  buildRoutineLocal,
  classAlerts,
  DEFAULT_LOCALE,
  isLocale,
  localIsoDate,
  readSetting,
  REMINDER_PREFIX,
  reminderMinutes,
  ROUTINE_TABLES,
  t,
  upcomingReminders,
  type Locale,
  type Row,
  type RoutineTable,
  type SettingKey,
  type SettingValue,
} from "@nfe/core";
import { classAlertsAvailable, clearClassAlerts, setClassAlerts } from "../../modules/class-alerts";
import { readGuestLocale } from "../lib/locale";
import { kvGet, loadTable } from "../sync/db";

const CHOICE_KEY = "nfe.reminders";
export const REMINDER_CHANNEL_ID = "reminders";

/** The saved choice on this phone: "off", minutes, or null (the admin's default). */
export function readReminderChoice(): Promise<string | null> {
  return SecureStore.getItemAsync(CHOICE_KEY);
}

export async function saveReminderChoice(minutes: number): Promise<void> {
  await SecureStore.setItemAsync(CHOICE_KEY, minutes > 0 ? String(minutes) : "off");
  await rescheduleReminders();
}

/** Asks for notification permission; false when the user said no. */
export async function allowReminders(): Promise<boolean> {
  try {
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") ({ status } = await Notifications.requestPermissionsAsync());
    return status === "granted";
  } catch {
    return false;
  }
}

async function cancelReminders(): Promise<void> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => n.identifier.startsWith(REMINDER_PREFIX))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
}

async function schedule(): Promise<void> {
  const [settings, choice, meRaw] = await Promise.all([
    loadTable<{ key: string; value: unknown }>("app_settings"),
    readReminderChoice(),
    kvGet("me"),
  ]);
  const setting = <K extends SettingKey>(key: K): SettingValue<K> =>
    readSetting(key, settings.find((s) => s.key === key)?.value);
  const minutes = reminderMinutes(choice, setting("reminders"));
  const me = meRaw ? (JSON.parse(meRaw) as Row) : null;

  await cancelReminders();
  if (minutes <= 0 || !me) return clearClassAlerts();

  const locale: Locale = isLocale(me.locale)
    ? me.locale
    : ((await readGuestLocale()) ?? DEFAULT_LOCALE);
  const entries = await Promise.all(
    ROUTINE_TABLES.map(async (n) => [n, await loadTable<Row>(n)] as const),
  );
  const home = setting("department");
  const local = buildRoutineLocal(Object.fromEntries(entries) as Record<RoutineTable, Row[]>, {
    locale,
    workingDays: setting("week").working_days,
    homeCode: home.code,
    homeName: locale === "bn" ? home.name_bn : home.name_en,
    profile: {
      id: typeof me.id === "string" ? me.id : null,
      batch_id: typeof me.batch_id === "string" ? me.batch_id : null,
      section_id: typeof me.section_id === "string" ? me.section_id : null,
      lab_group_id: typeof me.lab_group_id === "string" ? me.lab_group_id : null,
      account_type: typeof me.account_type === "string" ? me.account_type : null,
      faculty_id: typeof me.faculty_id === "string" ? me.faculty_id : null,
    },
  });
  // A student's class, or a teacher's own classes (FAC-3).
  if (!local.data || !local.viewer) return clearClassAlerts();

  const now = new Date();
  if (Platform.OS === "android" && classAlertsAvailable) {
    const alerts = classAlerts({
      data: local.data,
      student: local.viewer,
      names: local.names,
      now,
      today: localIsoDate(now),
      minutes,
      locale,
    });
    setClassAlerts(
      alerts.map((a) => ({
        id: a.id,
        course: a.course,
        meta: a.meta,
        startMs: a.startMs,
        endMs: a.endMs,
        remindMs: a.remindMs,
        url: Linking.createURL("/routine", { queryParams: { date: a.date } }),
      })),
      {
        live: t(locale, "rem.alert.live"),
        soon: t(locale, "rem.alert.soon"),
        left: t(locale, "rem.alert.left"),
        in: t(locale, "rem.alert.in"),
        liveChannel: t(locale, "rem.liveChannel"),
        soonChannel: t(locale, "rem.channel"),
      },
    );
    return;
  }

  const reminders = upcomingReminders({
    data: local.data,
    student: local.viewer,
    names: local.names,
    now,
    today: localIsoDate(now),
    minutes,
    locale,
  });
  if (!reminders.length) return;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
      name: t(locale, "rem.channel"),
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  for (const r of reminders) {
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: {
        title: r.title,
        subtitle: r.subtitle,
        body: r.body,
        data: { reminder: true, date: r.date },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: r.at,
        channelId: REMINDER_CHANNEL_ID,
      },
    });
  }
}

let queue: Promise<void> = Promise.resolve();

/** Runs one at a time; a failure (no native module, no permission) leaves the app working. */
export function rescheduleReminders(): Promise<void> {
  queue = queue.then(() => schedule().catch(() => undefined));
  return queue;
}
