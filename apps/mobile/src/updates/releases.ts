/**
 * UPD-2 (APP_UPDATES.md §2): compare this build with the newest release of
 * its platform and channel from the local `app_releases` copy, so the check
 * also works offline and runs again whenever a sync brings a new release.
 */
import * as Application from "expo-application";
import Constants from "expo-constants";
import * as Updates from "expo-updates";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Platform } from "react-native";
import {
  buildCode,
  checkRelease,
  releaseChannel,
  releaseLink,
  type ReleaseCheck,
  type ReleaseRow,
} from "@nfe/core";
import { supabase } from "../lib/supabase";
import { kvGet, kvSet } from "../sync/db";
import { useTables } from "../sync/use-tables";

const DISMISSED = "updates.dismissed";

/** This build: version name, build number (Android versionCode / iOS build) and channel. */
export const runningBuild = {
  versionName: Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? "",
  code: buildCode(Application.nativeBuildVersion),
  platform: Platform.OS,
  channel: releaseChannel(Updates.channel),
};

/** Local day ("YYYY-MM-DD"): a dismissed sheet comes back the next day. */
function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function releaseUrl(release: ReleaseRow): string | null {
  return releaseLink(
    release,
    (path) => supabase.storage.from("app-releases").getPublicUrl(path).data.publicUrl,
  );
}

export interface ReleaseState {
  /** With today's dismissal applied: what the app shows by itself. */
  check: ReleaseCheck;
  /** Ignoring dismissals: what "Check for updates" shows. */
  latest: ReleaseCheck;
  dismiss: () => void;
}

export function useReleaseCheck(): ReleaseState {
  const local = useTables(["app_releases"]);
  const [dismissed, setDismissed] = useState<number | null>(null);

  useEffect(() => {
    void kvGet(DISMISSED).then((raw) => {
      const [day, code] = (raw ?? "").split("|");
      if (day === today()) setDismissed(Number(code) || null);
    });
  }, []);

  const releases = useMemo(() => (local?.app_releases ?? []) as unknown as ReleaseRow[], [local]);
  const base = {
    releases,
    platform: runningBuild.platform,
    channel: runningBuild.channel,
    runningCode: runningBuild.code,
  };
  const latest = checkRelease(base);
  const check = checkRelease({ ...base, dismissedCode: dismissed });

  const code = latest.kind === "available" ? latest.release.version_code : null;
  const dismiss = useCallback(() => {
    if (code === null) return;
    setDismissed(code);
    void kvSet(DISMISSED, `${today()}|${code}`);
  }, [code]);

  return { check, latest, dismiss };
}
