/**
 * Local routine data for the phone screens: the synced tables passed through
 * `buildRoutineLocal` from `@nfe/core` (the web does the same), plus the
 * teacher photo URL (SYNC-1: local only).
 */
import { useMemo } from "react";
import { buildRoutineLocal, ROUTINE_TABLES, str, type Row, type RoutineLocal } from "@nfe/core";
import { useAuth } from "../auth/auth-provider";
import { supabase } from "../lib/supabase";
import { useSettings } from "../settings/use-settings";
import { useTables } from "../sync/use-tables";

export { str };
export type { Names, RoomInfo, Row, RoutineLocal, Version } from "@nfe/core";

/**
 * Public photo URL of a teacher (bucket `faculty-photos`), refreshed when the
 * row changes; otherwise their linked account's photo.
 */
export function facultyPhotoUrl(row: Row | undefined): string | undefined {
  const path = str(row?.photo_path);
  // No uploaded photo: the photo of the teacher's own account (Google), if linked.
  if (!path) return str(row?.account_photo) || undefined;
  const url = supabase.storage.from("faculty-photos").getPublicUrl(path).data.publicUrl;
  return `${url}?v=${encodeURIComponent(str(row?.updated_at))}`;
}

export function useRoutineData(): RoutineLocal {
  const local = useTables(ROUTINE_TABLES);
  const setting = useSettings();
  const auth = useAuth();
  const locale = auth.locale;
  // readSetting parses on every call; a string keeps the memo stable.
  const workingKey = setting("week").working_days.join(",");
  const home = setting("department");
  const homeCode = home.code;
  const homeName = locale === "bn" ? home.name_bn : home.name_en;
  const profile = auth.stage === "ready" ? auth.profile : null;

  return useMemo(
    () =>
      buildRoutineLocal(local, {
        locale,
        workingDays: workingKey.split(",").map(Number),
        homeCode,
        homeName,
        profile,
      }),
    [local, locale, workingKey, profile, homeCode, homeName],
  );
}
