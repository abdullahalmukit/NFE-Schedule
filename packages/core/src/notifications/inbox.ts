/**
 * The notifications screen's two tabs: the user's own notifications and the
 * department's notices. "Clear all" hides everything up to a moment on this
 * device only (nothing is deleted on the server); "Mark all as read" for
 * department notices is also a moment kept on the device.
 */
import type { NoticeRow } from "../academics/feed";

export const INBOX_TABS = ["mine", "department"] as const;
export type InboxTab = (typeof INBOX_TABS)[number];

/** Items created after `clearedAt` (ISO); all of them when nothing was cleared. */
export function afterCleared<T extends { created_at: string }>(
  items: readonly T[],
  clearedAt: string | null | undefined,
): T[] {
  if (!clearedAt) return [...items];
  return items.filter((i) => i.created_at > clearedAt);
}

/** Department-wide notices still shown (not deleted, not expired), pinned first, newest first. */
export function departmentNotices<T extends NoticeRow>(notices: readonly T[], nowIso: string): T[] {
  return notices
    .filter(
      (n) => n.scope === "department" && !n.deleted_at && (!n.expires_at || n.expires_at > nowIso),
    )
    .sort(
      (a, b) => Number(b.pinned) - Number(a.pinned) || b.published_at.localeCompare(a.published_at),
    );
}

/** Department notices after "Clear all". */
export function visibleNotices<T extends NoticeRow>(
  notices: readonly T[],
  clearedAt: string | null | undefined,
): T[] {
  return clearedAt ? notices.filter((n) => n.published_at > clearedAt) : [...notices];
}

/** A department notice is unread when it was published after the last "Mark all as read". */
export function noticeUnread(notice: NoticeRow, readAt: string | null | undefined): boolean {
  return !readAt || notice.published_at > readAt;
}

/** The newest of two ISO moments (a later clear also counts as read). */
export function laterIso(
  a: string | null | undefined,
  b: string | null | undefined,
): string | null {
  if (!a) return b ?? null;
  if (!b) return a;
  return a > b ? a : b;
}

/** One piece of a message: plain text, or a link when `url` is set. */
export interface TextPart {
  text: string;
  url?: string;
}

const LINK = /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi;

/** Splits a message so links can be shown clickable; "www." links get https://. */
export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const m of text.matchAll(LINK)) {
    // Trailing punctuation usually ends the sentence, not the link.
    const raw = m[0].replace(/[.,;:!?)\]]+$/, "");
    const at = m.index ?? 0;
    if (at > last) parts.push({ text: text.slice(last, at) });
    parts.push({ text: raw, url: raw.startsWith("www.") ? `https://${raw}` : raw });
    last = at + raw.length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

/** Full text of a notice notification (the event keeps only the first 140 characters). */
export function fullNotificationBody(
  item: { kind: string; data: Record<string, unknown> },
  shown: string,
  notices: readonly { id: string; body: string }[],
): string {
  if (item.kind !== "notice") return shown;
  const notice = notices.find((x) => x.id === item.data.id);
  return notice && notice.body.length > shown.length ? notice.body : shown;
}
