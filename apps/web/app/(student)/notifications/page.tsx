"use client";
/**
 * N-13 in two tabs: the user's own notifications (unread dots; a click opens
 * the related page, NT-3) and the department's notices. Both have "Mark all as
 * read" and "Clear all"; clearing hides items in this browser only.
 */
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  departmentNotices,
  fullNotificationBody,
  formatClock,
  formatDay,
  laterIso,
  noticeUnread,
  notificationTarget,
  renderNotification,
  splitLinks,
  visibleNotices,
  type InboxTab,
  type NoticeRow,
} from "@nfe/core";
import { Card, cx, EmptyState, Icon, Pill, SegmentedControl, gradientBg } from "@nfe/ui/web";
import { kvGet, kvSet } from "@/lib/offline/db";
import { useNotifications } from "@/lib/offline/notifications";
import { useStudent } from "@/lib/offline/student-context";
import { useRoutineData, useSettings } from "@/lib/offline/use-local";
import { PageHeader } from "../_components/page-header";

const ROUTES = {
  changes: "/changes",
  routine: "/routine",
  academics: "/academics",
  cr: "/academics",
  home: "/",
} as const;

const ACTION =
  "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 font-body text-small font-semibold disabled:opacity-40";

/** "2026-11-22T07:10:00Z" → "Sun 22 Nov · 01:10" in this device's time zone. */
function when(iso: string, locale: "en" | "bn"): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  const day = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return `${formatDay(day, locale)} · ${formatClock(`${pad(d.getHours())}:${pad(d.getMinutes())}`, locale)}`;
}

function Row(p: {
  unread: boolean;
  icon: "bell" | "megaphone";
  title: string;
  body?: string;
  time: string;
  pinned?: string;
  first: boolean;
  expanded: boolean;
  onClick: () => void;
  open?: { label: string; onClick: () => void };
}) {
  const inner = (
    <>
      <span
        className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white"
        style={{ background: gradientBg(p.icon === "bell" ? "ocean" : "sunset") }}
      >
        <Icon name={p.icon} size={16} />
        {p.unread ? (
          <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-warning" />
        ) : null}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          className={cx(
            "font-body text-body",
            !p.expanded && "line-clamp-2",
            p.unread && "font-bold",
          )}
        >
          {p.title}
        </span>
        {p.body ? (
          <span
            className={cx(
              "font-body text-small break-words whitespace-pre-line text-text-muted",
              !p.expanded && "line-clamp-3",
            )}
          >
            {p.expanded
              ? splitLinks(p.body).map((part, i) =>
                  part.url ? (
                    <a
                      key={i}
                      href={part.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-accent underline"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {part.text}
                    </a>
                  ) : (
                    part.text
                  ),
                )
              : p.body}
          </span>
        ) : null}
        {p.expanded && p.open ? (
          <button
            type="button"
            className="self-start font-body text-small font-semibold text-accent"
            onClick={(e) => {
              e.stopPropagation();
              p.open!.onClick();
            }}
          >
            {p.open.label}
          </button>
        ) : null}
        <span className="flex items-center gap-2 font-body text-caption text-text-faint">
          {p.time}
          {p.pinned ? <Pill label={p.pinned} tone="warning" size="sm" /> : null}
        </span>
      </span>
    </>
  );
  const cls = cx("flex w-full gap-3 py-3 text-left", !p.first && "border-t border-border");
  // A div, not a button: the expanded text holds links and its own button.
  return (
    <div
      role="button"
      tabIndex={0}
      aria-expanded={p.expanded}
      onClick={p.onClick}
      onKeyDown={(e) => {
        if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          p.onClick();
        }
      }}
      className={cx(cls, "cursor-pointer hover:opacity-90")}
    >
      {inner}
    </div>
  );
}

export default function NotificationsPage() {
  const { tr, locale, userId } = useStudent();
  const router = useRouter();
  const n = useNotifications();
  const setting = useSettings();
  const local = useRoutineData();
  const templates = setting("notifications.templates");
  const [tab, setTab] = useState<InboxTab>("mine");
  const [expanded, setExpanded] = useState<string | null>(null);
  const toggle = (id: string) => setExpanded((cur) => (cur === id ? null : id));

  // Department notices: read and cleared moments kept in this browser.
  const who = userId ?? "guest";
  const readKey = `notices.department.read:${who}`;
  const clearKey = `notices.department.cleared:${who}`;
  const [readAt, setReadAt] = useState<string | null>(null);
  const [clearedAt, setClearedAt] = useState<string | null>(null);
  useEffect(() => {
    void kvGet<string>(readKey).then((v) => setReadAt(v ?? null));
    void kvGet<string>(clearKey).then((v) => setClearedAt(v ?? null));
  }, [readKey, clearKey]);

  const rows = useMemo(
    () =>
      n.list.map((item) => {
        const text = renderNotification(item, locale, templates);
        const notices = local.notices as unknown as NoticeRow[];
        return { item, text: { ...text, body: fullNotificationBody(item, text.body, notices) } };
      }),
    [n.list, locale, templates, local.notices],
  );
  const notices = useMemo(
    () =>
      visibleNotices(
        departmentNotices(local.notices as unknown as NoticeRow[], new Date().toISOString()),
        clearedAt,
      ),
    [local.notices, clearedAt],
  );
  const seenAt = laterIso(readAt, clearedAt);
  const deptUnread = notices.filter((x) => noticeUnread(x, seenAt)).length;

  const markAll = async () => {
    if (tab === "mine") {
      await n.markRead(n.list.map((i) => i.id));
      return;
    }
    const at = new Date().toISOString();
    setReadAt(at);
    await kvSet(readKey, at);
  };
  const clearAll = async () => {
    if (!window.confirm(tr("notif.clearConfirm"))) return;
    if (tab === "mine") {
      await n.clearAll();
      return;
    }
    const at = new Date().toISOString();
    setClearedAt(at);
    await kvSet(clearKey, at);
  };

  const count = tab === "mine" ? rows.length : notices.length;
  const unread = tab === "mine" ? n.unread : deptUnread;
  const mineBlocked = tab === "mine" && !n.signedIn;

  return (
    <>
      <PageHeader title={tr("notif.title")} />

      <SegmentedControl<InboxTab>
        options={[
          {
            value: "mine",
            label: n.unread ? `${tr("notif.tabMine")} · ${n.unread}` : tr("notif.tabMine"),
          },
          {
            value: "department",
            label: deptUnread ? `${tr("notif.tabDept")} · ${deptUnread}` : tr("notif.tabDept"),
          },
        ]}
        value={tab}
        onChange={setTab}
      />

      {mineBlocked ? null : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!unread}
            onClick={() => void markAll()}
            className={cx(ACTION, "bg-accent-soft text-accent")}
          >
            <Icon name="checkAll" size={16} />
            {tr("notif.markAll")}
          </button>
          <button
            type="button"
            disabled={!count}
            onClick={() => void clearAll()}
            className={cx(ACTION, "bg-danger-soft text-danger")}
          >
            <Icon name="trash" size={16} />
            {tr("notif.clearAll")}
          </button>
        </div>
      )}

      {tab === "mine" ? (
        !n.signedIn ? (
          <Card>
            <p className="font-body text-body text-text-muted">{tr("ac.signIn")}</p>
          </Card>
        ) : (
          <>
            {n.saved ? (
              <p className="font-body text-caption text-warning">{tr("notif.saved")}</p>
            ) : null}
            {rows.length === 0 ? (
              n.loading ? null : (
                <EmptyState icon="bell" gradient="ocean" title={tr("notif.empty")} />
              )
            ) : (
              <Card padding="md">
                {rows.map(({ item, text }, i) => (
                  <Row
                    key={item.id}
                    first={i === 0}
                    unread={!n.isRead(item)}
                    icon="bell"
                    title={text.title}
                    body={text.body || undefined}
                    time={when(item.created_at, locale)}
                    expanded={expanded === item.id}
                    onClick={() => {
                      toggle(item.id);
                      if (!n.isRead(item)) void n.markRead([item.id]);
                    }}
                    open={{
                      label: tr("notif.open"),
                      onClick: () => router.push(ROUTES[notificationTarget(item)]),
                    }}
                  />
                ))}
              </Card>
            )}
          </>
        )
      ) : notices.length === 0 ? (
        <EmptyState icon="megaphone" gradient="sunset" title={tr("notif.deptEmpty")} />
      ) : (
        <Card padding="md">
          {notices.map((x, i) => (
            <Row
              key={x.id}
              first={i === 0}
              unread={noticeUnread(x, seenAt)}
              icon="megaphone"
              title={x.title}
              body={x.body}
              time={when(x.published_at, locale)}
              pinned={x.pinned ? tr("notif.pinned") : undefined}
              expanded={expanded === x.id}
              onClick={() => toggle(x.id)}
            />
          ))}
        </Card>
      )}
    </>
  );
}
