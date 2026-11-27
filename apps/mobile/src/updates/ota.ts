/**
 * UPD-1 over-the-air updates (APP_UPDATES.md §1). expo-updates checks and
 * downloads at launch by itself (`checkAutomatically: ON_LOAD`); once an
 * update is ready the app shows "Update ready — Restart", or restarts at once
 * when this version is below `app_settings.ota.force_restart_below`. Ignored,
 * the update applies on the next cold start.
 */
import Constants from "expo-constants";
import * as Updates from "expo-updates";
import { useCallback, useEffect, useRef } from "react";
import { forceRestart } from "@nfe/core";

export type OtaCheck = "none" | "downloaded" | "failed";

export function useOta(threshold: string | null) {
  const { isUpdatePending } = Updates.useUpdates();
  const restarting = useRef(false);

  const restart = useCallback(() => {
    if (restarting.current) return;
    restarting.current = true;
    void Updates.reloadAsync().catch(() => {
      restarting.current = false;
    });
  }, []);

  // The running bundle's version: after an update, its own app config.
  const version = Constants.expoConfig?.version ?? null;
  const force = isUpdatePending && forceRestart(version, threshold);
  useEffect(() => {
    if (force) restart();
  }, [force, restart]);

  /** "Check for updates" in Settings: look for an OTA update now and download it. */
  const checkNow = useCallback(async (): Promise<OtaCheck> => {
    if (!Updates.isEnabled) return "none";
    try {
      const found = await Updates.checkForUpdateAsync();
      if (!found.isAvailable) return "none";
      const fetched = await Updates.fetchUpdateAsync();
      return fetched.isNew ? "downloaded" : "none";
    } catch {
      return "failed";
    }
  }, []);

  return { ready: isUpdatePending, restart, checkNow };
}
