/**
 * Admin settings from the local `app_settings` copy, with the safe defaults
 * from `@nfe/core` when a key is missing or invalid (ADMIN_CUSTOMIZATION).
 */
import { useCallback } from "react";
import { readSetting, type SettingKey, type SettingValue } from "@nfe/core";
import { useTables } from "../sync/use-tables";

export type ReadSetting = <K extends SettingKey>(key: K) => SettingValue<K>;

export function useSettings(): ReadSetting {
  const local = useTables(["app_settings"]);
  const rows = local?.app_settings;
  return useCallback(
    <K extends SettingKey>(key: K) =>
      readSetting(key, rows?.find((r) => r.key === key && !r.deleted_at)?.value),
    [rows],
  );
}
