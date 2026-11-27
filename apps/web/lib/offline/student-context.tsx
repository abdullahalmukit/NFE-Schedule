"use client";
/**
 * Who is looking and in which language, for the student pages' client
 * components (the server layout reads it once with `getAppState`), plus the
 * sync triggers of the browser (SYNC-2, SYNC-5): page load, the tab coming
 * back, the network coming back, the refresh button.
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
import {
  freshness,
  SYNC_TABLES,
  t,
  type AuthStage,
  type Freshness,
  type Locale,
  type MessageKey,
  type SyncOutcome,
} from "@nfe/core";
import { getState, switchOwner } from "./db";
import { emitChange, onChange } from "./events";
import { relinkPush } from "./push";
import { runSync } from "./runner";

interface StudentContextValue {
  stage: AuthStage;
  locale: Locale;
  userId: string | null;
  tr: (key: MessageKey) => string;
  freshness: Freshness;
  online: boolean;
  syncing: boolean;
  refresh: () => Promise<SyncOutcome | null>;
}

const StudentContext = createContext<StudentContextValue | null>(null);

export function StudentProvider(p: {
  stage: AuthStage;
  locale: Locale;
  userId: string | null;
  overrides: Partial<Record<MessageKey, string>>;
  children: ReactNode;
}) {
  const owner = p.userId ?? "guest";
  const [fresh, setFresh] = useState<Freshness>({ kind: "never" });
  const [online, setOnline] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const updateFreshness = useCallback(async () => setFresh(freshness(await getState())), []);
  const run = useCallback(
    async (reason: Parameters<typeof runSync>[0]) => {
      setSyncing(true);
      try {
        return await runSync(reason);
      } finally {
        setSyncing(false);
        void updateFreshness();
      }
    },
    [updateFreshness],
  );

  // A new account (or a guest) in this browser: clear the previous one's data, then sync.
  useEffect(() => {
    void (async () => {
      if (await switchOwner(owner)) {
        emitChange([...SYNC_TABLES, "me"]);
        void relinkPush();
      }
      await updateFreshness();
      await run("start");
    })();
  }, [owner, run, updateFreshness]);

  useEffect(() => {
    setOnline(navigator.onLine);
    const visible = () => {
      if (document.visibilityState === "visible") void run("foreground");
    };
    const up = () => {
      setOnline(true);
      void run("network");
    };
    const down = () => setOnline(false);
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    const changed = onChange(() => void updateFreshness());
    // The "5 min ago" label moves on by itself.
    const tick = setInterval(() => void updateFreshness(), 60_000);
    return () => {
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
      changed();
      clearInterval(tick);
    };
  }, [run, updateFreshness]);

  const { locale, overrides, stage, userId } = p;
  const value = useMemo<StudentContextValue>(
    () => ({
      stage,
      locale,
      userId,
      tr: (key) => t(locale, key, overrides),
      freshness: fresh,
      online,
      syncing,
      refresh: () => run("refresh"),
    }),
    [stage, locale, userId, overrides, fresh, online, syncing, run],
  );
  return <StudentContext.Provider value={value}>{p.children}</StudentContext.Provider>;
}

export function useStudent(): StudentContextValue {
  const v = useContext(StudentContext);
  if (!v) throw new Error("useStudent outside StudentProvider");
  return v;
}
