"use client";
/**
 * Hooks for the student pages: local tables (reloaded when a sync or an
 * offline write changes them), the admin settings, the own profile and the
 * routine data built by `@nfe/core` — the same data the phone shows.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  buildRoutineLocal,
  readSetting,
  ROUTINE_TABLES,
  type RoutineLocal,
  type SettingKey,
  type SettingValue,
} from "@nfe/core";
import { kvGet, loadTable } from "./db";
import { onChange } from "./events";
import { useStudent } from "./student-context";

export type Tables<K extends string> = Record<K, Record<string, unknown>[]>;

export function useTables<K extends string>(names: readonly K[]): Tables<K> | null {
  const [data, setData] = useState<Tables<K> | null>(null);
  const key = names.join(",");
  useEffect(() => {
    let alive = true;
    const list = key.split(",") as K[];
    const load = async () => {
      const entries = await Promise.all(list.map(async (n) => [n, await loadTable(n)] as const));
      if (alive) setData(Object.fromEntries(entries) as Tables<K>);
    };
    void load();
    const off = onChange((changed) => {
      if (changed.some((t) => list.includes(t as K))) void load();
    });
    return () => {
      alive = false;
      off();
    };
  }, [key]);
  return data;
}

export type ReadSetting = <K extends SettingKey>(key: K) => SettingValue<K>;

/** Admin settings from the local copy, with the safe defaults from `@nfe/core`. */
export function useSettings(): ReadSetting {
  const local = useTables(["app_settings"]);
  const rows = local?.app_settings;
  return useCallback(
    <K extends SettingKey>(key: K) =>
      readSetting(key, rows?.find((r) => r.key === key && !r.deleted_at)?.value),
    [rows],
  );
}

export interface MeRow {
  id: string;
  full_name: string | null;
  email: string;
  account_type: string;
  batch_id: string | null;
  section_id: string | null;
  lab_group_id: string | null;
  faculty_id: string | null;
  /** Signed up before their batch's routine was published (ONB-2). */
  awaiting_routine: boolean;
  locale: string;
  /** Photo from the Google account (set at sign-up). */
  avatar_url?: string | null;
}

/** The signed-in user's profile from the last sync (`sync_pull` → `me`). */
export function useMe(): MeRow | null {
  const [me, setMe] = useState<MeRow | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => void kvGet<MeRow>("me").then((v) => alive && setMe(v));
    load();
    const off = onChange((changed) => {
      if (changed.includes("me")) load();
    });
    return () => {
      alive = false;
      off();
    };
  }, []);
  return me;
}

export function useRoutineData(): RoutineLocal {
  const local = useTables(ROUTINE_TABLES);
  const setting = useSettings();
  const { locale, stage } = useStudent();
  const me = useMe();
  const workingKey = setting("week").working_days.join(",");
  const home = setting("department");
  const homeCode = home.code;
  const homeName = locale === "bn" ? home.name_bn : home.name_en;
  const profile = stage === "ready" ? me : null;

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
