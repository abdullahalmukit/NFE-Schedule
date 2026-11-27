/**
 * Notifications on the phone (NT-2, NT-3): registers this device for push,
 * syncs when a push arrives, opens the related screen when one is tapped, and
 * keeps the in-app list (N-13) with its unread dot. The list is fetched with
 * `my_notifications` and saved on the phone, so it still shows offline; reads
 * made offline are kept and sent on the next fetch. "Clear all" hides the list
 * up to now on this phone only (and marks it read).
 */
import * as Notifications from "expo-notifications";
import { router, type Href } from "expo-router";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  afterCleared,
  notificationTarget,
  REMINDER_PREFIX,
  unreadCount,
  type NotificationTarget,
  type PushData,
} from "@nfe/core";
import { useAuth } from "../auth/auth-provider";
import { supabase } from "../lib/supabase";
import { kvGet, kvSet } from "../sync/db";
import { runSync } from "../sync/runner";
import { configureForegroundPushes, registerDevice } from "./device";

export interface NotificationItem {
  id: string;
  kind: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  created_at: string;
  read: boolean;
}

interface NotificationsContextValue {
  list: NotificationItem[];
  unread: number;
  /** True while showing the list saved on the phone because the fetch failed. */
  saved: boolean;
  loading: boolean;
  refresh(): Promise<void>;
  markRead(ids: string[]): Promise<void>;
  /** Hides every notification so far on this phone and marks them read. */
  clearAll(): Promise<void>;
  isRead(item: NotificationItem): boolean;
  open(item: Pick<NotificationItem, "id" | "kind">): void;
}

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

const ROUTES: Record<NotificationTarget, Href> = {
  changes: "/changes",
  routine: "/(tabs)/routine",
  academics: "/(tabs)/academics",
  cr: "/apply-cr",
  home: "/(tabs)",
};

configureForegroundPushes();

/** A tapped class reminder (NT-4) opens that day's routine. */
function openReminder(response: Notifications.NotificationResponse): boolean {
  if (!response.notification.request.identifier.startsWith(REMINDER_PREFIX)) return false;
  const date = response.notification.request.content.data?.date;
  router.navigate({
    pathname: "/routine",
    params: typeof date === "string" ? { date } : {},
  });
  return true;
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { stage, session, locale } = useAuth();
  const owner = session?.user.id ?? null;
  const [list, setList] = useState<NotificationItem[]>([]);
  const [pending, setPending] = useState<Set<string>>(new Set());
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);
  const pendingRef = useRef(pending);
  pendingRef.current = pending;

  const listKey = owner ? `notifications.list:${owner}` : null;
  const readsKey = owner ? `notifications.reads:${owner}` : null;
  const clearedKey = owner ? `notifications.cleared:${owner}` : null;
  const [clearedAt, setClearedAt] = useState<string | null>(null);

  const savePending = useCallback(
    async (next: Set<string>) => {
      setPending(next);
      if (readsKey) await kvSet(readsKey, JSON.stringify([...next]));
    },
    [readsKey],
  );

  /** Sends reads made offline; keeps them if the network fails. */
  const flushReads = useCallback(async () => {
    const ids = [...pendingRef.current];
    if (!ids.length) return;
    const { error } = await supabase.rpc("mark_notifications_read", { p_ids: ids });
    if (!error) {
      setList((l) => l.map((n) => (ids.includes(n.id) ? { ...n, read: true } : n)));
      await savePending(new Set([...pendingRef.current].filter((id) => !ids.includes(id))));
    }
  }, [savePending]);

  const refresh = useCallback(async () => {
    if (!listKey) return;
    setLoading(true);
    try {
      await flushReads();
      const { data, error } = await supabase.rpc("my_notifications", { p_limit: 100 });
      if (error || !data) {
        setSaved(true);
        return;
      }
      const next = data.map((n) => ({
        ...n,
        data: (n.data ?? {}) as Record<string, unknown>,
      }));
      setList(next);
      setSaved(false);
      await kvSet(listKey, JSON.stringify(next));
    } catch {
      setSaved(true);
    } finally {
      setLoading(false);
    }
  }, [listKey, flushReads]);

  const markRead = useCallback(
    async (ids: string[]) => {
      if (!readsKey) return;
      const fresh = ids.filter((id) => !list.find((n) => n.id === id)?.read);
      if (!fresh.length) return;
      await savePending(new Set([...pendingRef.current, ...fresh]));
      await flushReads();
    },
    [readsKey, list, savePending, flushReads],
  );

  const open = useCallback(
    (item: Pick<NotificationItem, "id" | "kind">) => {
      void markRead([item.id]);
      router.push(ROUTES[notificationTarget(item)]);
    },
    [markRead],
  );

  // Saved list first (offline), then the server.
  useEffect(() => {
    let alive = true;
    void (async () => {
      if (!listKey || !readsKey) {
        setList([]);
        setPending(new Set());
        return;
      }
      const [cached, reads, cleared] = await Promise.all([
        kvGet(listKey),
        kvGet(readsKey),
        clearedKey ? kvGet(clearedKey) : Promise.resolve(null),
      ]);
      if (!alive) return;
      setClearedAt(cleared);
      setList(cached ? (JSON.parse(cached) as NotificationItem[]) : []);
      setPending(new Set(reads ? (JSON.parse(reads) as string[]) : []));
      await refresh();
    })();
    return () => {
      alive = false;
    };
  }, [listKey, readsKey, clearedKey, refresh]);

  // Register this phone for push once the account (or guest) is known.
  useEffect(() => {
    if (stage === "sign-in" || stage === "disabled") return;
    void registerDevice(locale);
  }, [stage, owner, locale]);

  // A push arriving: sync at once (data.sync) and refresh the list.
  useEffect(() => {
    const received = Notifications.addNotificationReceivedListener((n) => {
      // A local class reminder (NT-4) is not a push: nothing to sync.
      if (n.request.identifier.startsWith(REMINDER_PREFIX)) return;
      void runSync("push");
      void refresh();
    });
    const tapped = Notifications.addNotificationResponseReceivedListener((response) => {
      if (openReminder(response)) return;
      const data = response.notification.request.content.data as Partial<PushData> | undefined;
      void runSync("push");
      if (data?.event_id && data.kind) open({ id: data.event_id, kind: data.kind });
    });
    return () => {
      received.remove();
      tapped.remove();
    };
  }, [refresh, open]);

  // The app was opened from a push while closed.
  const lastResponse = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!lastResponse || stage === "sign-in") return;
    const id = lastResponse.notification.request.identifier;
    if (id.startsWith(REMINDER_PREFIX)) {
      if (handled.current === id) return;
      handled.current = id;
      openReminder(lastResponse);
      return;
    }
    const data = lastResponse.notification.request.content.data as Partial<PushData> | undefined;
    if (!data?.event_id || !data.kind || handled.current === data.event_id) return;
    handled.current = data.event_id;
    open({ id: data.event_id, kind: data.kind });
  }, [lastResponse, stage, open]);

  const clearAll = useCallback(async () => {
    if (!clearedKey) return;
    const newest = list.reduce((m, n) => (n.created_at > m ? n.created_at : m), "");
    const nowIso = new Date().toISOString();
    const at = newest > nowIso ? newest : nowIso;
    setClearedAt(at);
    await kvSet(clearedKey, at);
    await markRead(list.map((n) => n.id));
  }, [clearedKey, list, markRead]);

  const value = useMemo<NotificationsContextValue>(() => {
    const visible = afterCleared(list, clearedAt);
    return {
      list: visible,
      unread: unreadCount(visible, pending),
      clearAll,
      saved,
      loading,
      refresh,
      markRead,
      isRead: (n) => n.read || pending.has(n.id),
      open,
    };
  }, [list, clearedAt, pending, saved, loading, refresh, markRead, clearAll, open]);
  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications(): NotificationsContextValue {
  const v = useContext(NotificationsContext);
  if (!v) throw new Error("useNotifications outside NotificationsProvider");
  return v;
}
