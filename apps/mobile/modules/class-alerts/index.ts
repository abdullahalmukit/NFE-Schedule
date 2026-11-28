/**
 * The phone's own class notification on Android (native code in ./android):
 * an "upcoming" card before each class, then a live card with a progress bar
 * while it runs, removed at the end. Works with the app closed (alarms).
 *
 * `null` where the native part is missing (iOS, web, an APK built before this
 * module): the app then keeps the plain expo-notifications reminder.
 */
import { requireOptionalNativeModule } from "expo";

export interface ClassAlertItem {
  id: string;
  course: string;
  meta: string;
  startMs: number;
  endMs: number;
  remindMs: number | null;
  /** Deep link opened by a tap (that day's routine). */
  url: string;
}

export interface ClassAlertLabels {
  live: string;
  soon: string;
  /** Chip text while live; `%s` = the countdown. */
  left: string;
  /** Chip text before the class; `%s` = the countdown. */
  in: string;
  liveChannel: string;
  soonChannel: string;
}

interface NativeClassAlerts {
  set(itemsJson: string, labelsJson: string): void;
  clear(): void;
}

const native = requireOptionalNativeModule<NativeClassAlerts>("ClassAlerts");

export const classAlertsAvailable = native !== null;

export function setClassAlerts(items: ClassAlertItem[], labels: ClassAlertLabels): void {
  native?.set(JSON.stringify(items), JSON.stringify(labels));
}

export function clearClassAlerts(): void {
  native?.clear();
}
