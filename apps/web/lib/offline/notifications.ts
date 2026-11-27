"use client";
/**
 * The in-app notification list on the web (N-13, NT-3): fetched with
 * `my_notifications` when online and kept in IndexedDB for offline; reads made
 * offline are kept and sent (`mark_notifications_read`) on the next fetch.
 */
import { useCallback, useEffect, useState } from "react";
import { unreadCount } from "@nfe/core";
import { createClient } from "../supabase/client";
import { kvGet, kvSet } from "./db";
import { useStudent } from "./student-context";

export interface NotificationItem {
  id: string;
  kind: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  created_at: string;
  read: boolean;
}

export function useNotifications() {
  const { userId, stage } = useStudent();
  const owner = stage === "ready" ? userId : null;
  const listKey = owner ? `notifications.list:${owner}` : null;
  const readsKey = owner ? `notifications.reads:${owner}` : null;
  const [list, setList] = useState<NotificationItem[]>([]);
  const [pending, setPending] = useState<Set<string>>(new Set());
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!listKey || !readsKey) return;
    setLoading(true);
    const supabase = createClient();
    try {
      // Reads made offline first.
      const reads = new Set((await kvGet<string[]>(readsKey)) ?? []);
      if (reads.size) {
        const { error } = await supabase.rpc("mark_notifications_read", { p_ids: [...reads] });
        if (!error) {
          reads.clear();
          await kvSet(readsKey, []);
        }
      }
      setPending(reads);
      const { data, error } = await supabase.rpc("my_notifications", { p_limit: 100 });
      if (error || !data) {
        setSaved(true);
        return;
      }
      const next = data.map((n) => ({ ...n, data: (n.data ?? {}) as Record<string, unknown> }));
      setList(next);
      setSaved(false);
      await kvSet(listKey, next);
    } catch {
      setSaved(true);
    } finally {
      setLoading(false);
    }
  }, [listKey, readsKey]);

  useEffect(() => {
    if (!listKey || !readsKey) return;
    void (async () => {
      setList((await kvGet<NotificationItem[]>(listKey)) ?? []);
      setPending(new Set((await kvGet<string[]>(readsKey)) ?? []));
      await refresh();
    })();
  }, [listKey, readsKey, refresh]);

  const markRead = useCallback(
    async (ids: string[]) => {
      if (!readsKey) return;
      const fresh = ids.filter((id) => !list.find((n) => n.id === id)?.read);
      if (!fresh.length) return;
      const next = new Set([...pending, ...fresh]);
      setPending(next);
      await kvSet(readsKey, [...next]);
      const { error } = await createClient().rpc("mark_notifications_read", { p_ids: [...next] });
      if (!error) {
        setList((l) => l.map((n) => (next.has(n.id) ? { ...n, read: true } : n)));
        setPending(new Set());
        await kvSet(readsKey, []);
      }
    },
    [readsKey, list, pending],
  );

  return {
    signedIn: Boolean(owner),
    list,
    saved,
    loading,
    unread: unreadCount(list, pending),
    isRead: (item: NotificationItem) => item.read || pending.has(item.id),
    refresh,
    markRead,
  };
}
