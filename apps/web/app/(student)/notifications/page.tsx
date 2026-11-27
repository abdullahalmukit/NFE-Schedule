"use client";
/** N-13: notifications with unread dots; a click opens the related page (NT-3). */
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { formatClock, formatDay, notificationTarget, renderNotification } from "@nfe/core";
import { Button, Card } from "@nfe/ui/web";
import { useNotifications } from "@/lib/offline/notifications";
import { useStudent } from "@/lib/offline/student-context";
import { useSettings } from "@/lib/offline/use-local";
import { PageHeader } from "../_components/page-header";

const ROUTES = {
  changes: "/changes",
  routine: "/routine",
  academics: "/academics",
  cr: "/academics",
  home: "/",
} as const;

/** "2026-11-22T07:10:00Z" → "Sun 22 Nov · 01:10" in this device's time zone. */
function when(iso: string, locale: "en" | "bn"): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  const day = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return `${formatDay(day, locale)} · ${formatClock(`${pad(d.getHours())}:${pad(d.getMinutes())}`, locale)}`;
}

export default function NotificationsPage() {
  const { tr, locale } = useStudent();
  const router = useRouter();
  const n = useNotifications();
  const setting = useSettings();
  const templates = setting("notifications.templates");
  const rows = useMemo(
    () => n.list.map((item) => ({ item, text: renderNotification(item, locale, templates) })),
    [n.list, locale, templates],
  );

  return (
    <>
      <PageHeader title={tr("notif.title")} />
      {!n.signedIn ? (
        <Card>
          <p className="font-body text-body text-text-muted">{tr("ac.signIn")}</p>
        </Card>
      ) : (
        <>
          {n.saved ? (
            <p className="font-body text-caption text-warning">{tr("notif.saved")}</p>
          ) : null}
          {rows.length === 0 ? (
            <Card>
              <p className="font-body text-body text-text-muted">
                {n.loading ? "" : tr("notif.empty")}
              </p>
            </Card>
          ) : (
            <>
              {n.unread > 0 ? (
                <Button
                  label={tr("notif.markAll")}
                  variant="secondary"
                  size="medium"
                  onClick={() => void n.markRead(n.list.map((i) => i.id))}
                />
              ) : null}
              <Card padding="md">
                {rows.map(({ item, text }, i) => {
                  const unread = !n.isRead(item);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        void n.markRead([item.id]);
                        router.push(ROUTES[notificationTarget(item)]);
                      }}
                      className={`flex w-full gap-3 py-3 text-left hover:opacity-80 ${i ? "border-t border-border" : ""}`}
                    >
                      <span
                        className={`mt-[7px] h-2 w-2 shrink-0 rounded-full ${unread ? "bg-warning" : ""}`}
                      />
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span
                          className={`line-clamp-2 font-body text-body ${unread ? "font-bold" : ""}`}
                        >
                          {text.title}
                        </span>
                        {text.body ? (
                          <span className="line-clamp-3 font-body text-small text-text-muted">
                            {text.body}
                          </span>
                        ) : null}
                        <span className="font-body text-caption text-text-faint">
                          {when(item.created_at, locale)}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </Card>
            </>
          )}
        </>
      )}
    </>
  );
}
