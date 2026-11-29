/**
 * App updates (UPD-1, UPD-2, N-15): shows the blocking update screen, the
 * "Version x is available" sheet and the over-the-air "Update ready" banner
 * over every screen, and gives Settings its "Check for updates".
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Alert } from "react-native";
import { checkRelease, t, type ReleaseRow } from "@nfe/core";
import { useAuth } from "../auth/auth-provider";
import { useSettings } from "../settings/use-settings";
import { loadTable } from "../sync/db";
import { useSync } from "../sync/sync-provider";
import { BlockingUpdate } from "./blocking-update";
import { OtaBanner } from "./ota-banner";
import { useOta } from "./ota";
import { buildInstalledAt, runningBuild, useReleaseCheck } from "./releases";
import { UpdateSheet } from "./update-sheet";

interface UpdatesContextValue {
  build: typeof runningBuild;
  checking: boolean;
  checkNow: () => Promise<void>;
}

const UpdatesContext = createContext<UpdatesContextValue | null>(null);

export function UpdatesProvider({ children }: { children: ReactNode }) {
  const { locale } = useAuth();
  const sync = useSync();
  const setting = useSettings();
  const releases = useReleaseCheck();
  const ota = useOta(setting("ota").force_restart_below);
  const [manual, setManual] = useState<ReleaseRow | null>(null);
  const [bannerClosed, setBannerClosed] = useState(false);
  const [openSaved, setOpenSaved] = useState(false);
  const [checking, setChecking] = useState(false);

  // "Open my saved routine" only lasts while offline.
  useEffect(() => {
    if (sync.online) setOpenSaved(false);
  }, [sync.online]);

  const { refresh, online } = sync;
  const { checkNow: otaCheck } = ota;
  const checkNow = useCallback(async () => {
    if (checking) return;
    setChecking(true);
    try {
      if (online) await refresh();
      const found = checkRelease({
        releases: await loadTable<ReleaseRow>("app_releases"),
        platform: runningBuild.platform,
        channel: runningBuild.channel,
        runningCode: runningBuild.code,
        installedAt: await buildInstalledAt(),
      });
      if (found.kind === "available") return setManual(found.release);
      if (found.kind === "required") return; // the blocking screen is already up
      const title = t(locale, "st.updates");
      if (!online) return Alert.alert(title, t(locale, "upd.checkFailed"));
      const result = await otaCheck();
      if (result === "downloaded") {
        setBannerClosed(false);
        Alert.alert(title, t(locale, "upd.downloaded"));
      } else {
        Alert.alert(title, t(locale, result === "failed" ? "upd.checkFailed" : "upd.upToDate"));
      }
    } finally {
      setChecking(false);
    }
  }, [checking, online, refresh, otaCheck, locale]);

  const value = useMemo(() => ({ build: runningBuild, checking, checkNow }), [checking, checkNow]);

  const { check, dismiss } = releases;
  const blocked = check.kind === "required" && !(openSaved && !online);
  const sheet = manual ?? (check.kind === "available" ? check.release : null);
  const closeSheet = () => {
    setManual(null);
    dismiss();
  };

  return (
    <UpdatesContext.Provider value={value}>
      {children}
      {!blocked && ota.ready && !bannerClosed ? (
        <OtaBanner locale={locale} onRestart={ota.restart} onClose={() => setBannerClosed(true)} />
      ) : null}
      <UpdateSheet release={blocked ? null : sheet} locale={locale} onClose={closeSheet} />
      {blocked && check.kind === "required" ? (
        <BlockingUpdate
          release={check.release}
          locale={locale}
          online={online}
          onOpenSaved={() => setOpenSaved(true)}
        />
      ) : null}
    </UpdatesContext.Provider>
  );
}

export function useAppUpdates(): UpdatesContextValue {
  const ctx = useContext(UpdatesContext);
  if (!ctx) throw new Error("useAppUpdates outside UpdatesProvider");
  return ctx;
}
