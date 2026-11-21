/**
 * Notification texts in the reader's language (NT-2, NT-3). The database
 * stores one English title / body per event plus structured `data`; push
 * messages (Edge Function push-dispatch) and the in-app list (N-13) both
 * build the shown text here from the admin's templates
 * (`app_settings.notifications.templates`).
 *
 * This file imports nothing: the push-dispatch Edge Function (Deno) imports it
 * directly, so keep it free of dependencies and of extensionless imports.
 */

export type NotificationLocale = "en" | "bn";

export const NOTIFICATION_TEMPLATE_KEYS = [
  "routine_published",
  "routine_ready",
  "class_cancelled",
  "class_rescheduled",
  "class_room_change",
  "class_makeup",
  "notice",
  "academic_event",
  "cr_approved",
  "cr_rejected",
  "signup_approved",
  "signup_rejected",
] as const;

export type NotificationTemplateKey = (typeof NOTIFICATION_TEMPLATE_KEYS)[number];

export interface LocalText {
  en: string;
  bn: string;
}

export interface NotificationTemplate {
  title: LocalText;
  body: LocalText;
}

export type NotificationTemplates = Record<NotificationTemplateKey, NotificationTemplate>;

/**
 * Placeholders: {title} {body} (the event's own text, e.g. a notice), {course},
 * {date}, {new_date}, {time}, {room}, {note}, {event_kind}. Empty ones are
 * dropped together with their " · " separator.
 */
export const DEFAULT_NOTIFICATION_TEMPLATES: NotificationTemplates = {
  routine_published: {
    title: { en: "Routine updated", bn: "রুটিন আপডেট হয়েছে" },
    body: {
      en: "Your class routine has changed. Tap to see what changed.",
      bn: "আপনার ক্লাস রুটিন পরিবর্তন হয়েছে। কী বদলেছে দেখতে ট্যাপ করুন।",
    },
  },
  routine_ready: {
    title: { en: "Your routine is live", bn: "আপনার রুটিন চালু হয়েছে" },
    body: {
      en: "Pick your section to see your classes.",
      bn: "ক্লাস দেখতে আপনার সেকশন বেছে নিন।",
    },
  },
  class_cancelled: {
    title: { en: "Class cancelled", bn: "ক্লাস বাতিল" },
    body: { en: "{course} · {date} · {note}", bn: "{course} · {date} · {note}" },
  },
  class_rescheduled: {
    title: { en: "Class rescheduled", bn: "ক্লাসের সময় বদলেছে" },
    body: {
      en: "{course} · {date} → {new_date} {time} · {note}",
      bn: "{course} · {date} → {new_date} {time} · {note}",
    },
  },
  class_room_change: {
    title: { en: "Room changed", bn: "রুম বদলেছে" },
    body: { en: "{course} · {date} · {room} · {note}", bn: "{course} · {date} · {room} · {note}" },
  },
  class_makeup: {
    title: { en: "Makeup class", bn: "মেকআপ ক্লাস" },
    body: {
      en: "{course} · {new_date} {time} · {room} · {note}",
      bn: "{course} · {new_date} {time} · {room} · {note}",
    },
  },
  notice: {
    title: { en: "{title}", bn: "{title}" },
    body: { en: "{body}", bn: "{body}" },
  },
  academic_event: {
    title: { en: "{event_kind}: {title}", bn: "{event_kind}: {title}" },
    body: { en: "{course} · {date} {time} · {room}", bn: "{course} · {date} {time} · {room}" },
  },
  cr_approved: {
    title: { en: "CR access approved", bn: "সিআর অনুমোদন পেয়েছেন" },
    body: { en: "{note}", bn: "{note}" },
  },
  cr_rejected: {
    title: { en: "CR request not approved", bn: "সিআর আবেদন অনুমোদিত হয়নি" },
    body: { en: "{note}", bn: "{note}" },
  },
  signup_approved: {
    title: { en: "Your account is approved", bn: "আপনার অ্যাকাউন্ট অনুমোদিত হয়েছে" },
    body: { en: "You can now open your routine.", bn: "এখন আপনি আপনার রুটিন দেখতে পারবেন।" },
  },
  signup_rejected: {
    title: { en: "Your account was not approved", bn: "আপনার অ্যাকাউন্ট অনুমোদিত হয়নি" },
    body: { en: "{note}", bn: "{note}" },
  },
};

const EVENT_KINDS: Record<string, LocalText> = {
  quiz: { en: "Quiz", bn: "কুইজ" },
  lab_exam: { en: "Lab exam", bn: "ল্যাব পরীক্ষা" },
  mid: { en: "Mid exam", bn: "মিড পরীক্ষা" },
  final: { en: "Final exam", bn: "ফাইনাল পরীক্ষা" },
  assignment: { en: "Assignment", bn: "অ্যাসাইনমেন্ট" },
  presentation: { en: "Presentation", bn: "প্রেজেন্টেশন" },
  other: { en: "Event", bn: "ইভেন্ট" },
};

/** English titles written by the database functions, used to tell approve from reject. */
const APPROVED_TITLES = new Set(["CR access approved", "Your account is approved"]);

/** One `notification_events` row as the dispatcher and `my_notifications` return it. */
export interface NotificationEventLike {
  kind: string;
  title: string;
  body: string;
  data?: Record<string, unknown> | null;
}

/** Which template an event uses; null for kinds without one (the stored text is shown). */
export function templateKeyOf(event: NotificationEventLike): NotificationTemplateKey | null {
  const data = event.data ?? {};
  switch (event.kind) {
    case "routine_published":
    case "routine_ready":
    case "notice":
    case "academic_event":
      return event.kind;
    case "class_exception": {
      const type = str(data.type);
      return type === "cancelled" ||
        type === "rescheduled" ||
        type === "room_change" ||
        type === "makeup"
        ? (`class_${type}` as NotificationTemplateKey)
        : null;
    }
    case "cr_status":
      return APPROVED_TITLES.has(event.title) ? "cr_approved" : "cr_rejected";
    case "signup_status":
      return APPROVED_TITLES.has(event.title) ? "signup_approved" : "signup_rejected";
    default:
      return null;
  }
}

/** Stored templates merged over the defaults (a missing or broken entry keeps its default). */
export function mergeTemplates(stored: unknown): NotificationTemplates {
  const out = { ...DEFAULT_NOTIFICATION_TEMPLATES };
  if (!stored || typeof stored !== "object") return out;
  for (const key of NOTIFICATION_TEMPLATE_KEYS) {
    const t = (stored as Record<string, unknown>)[key];
    if (isTemplate(t)) out[key] = t;
  }
  return out;
}

/** Title and body of an event in the reader's language. */
export function renderNotification(
  event: NotificationEventLike,
  locale: NotificationLocale,
  templates: NotificationTemplates = DEFAULT_NOTIFICATION_TEMPLATES,
): { title: string; body: string } {
  const key = templateKeyOf(event);
  if (!key) return { title: event.title, body: event.body };
  const template = templates[key] ?? DEFAULT_NOTIFICATION_TEMPLATES[key];
  // A routine summary typed by the admin replaces the template body.
  if (key === "routine_published" && event.body.trim() !== ROUTINE_DEFAULT_BODY) {
    return {
      title: fillTemplate(template.title[locale], vars(event, locale)),
      body: event.body.trim(),
    };
  }
  const v = vars(event, locale);
  const title = fillTemplate(template.title[locale], v);
  return { title: title || event.title, body: fillTemplate(template.body[locale], v) };
}

const ROUTINE_DEFAULT_BODY = "Your class routine has changed. Tap to see what changed.";

function vars(event: NotificationEventLike, locale: NotificationLocale): Record<string, string> {
  const d = event.data ?? {};
  const date = str(d.date);
  const kind = EVENT_KINDS[str(d.event_kind)];
  return {
    // An event's own title is kept in data.title when the stored title has a prefix.
    title: str(d.title) || event.title,
    body: event.body,
    course: str(d.course),
    date: formatDay(date, locale),
    new_date: formatDay(str(d.new_date) || date, locale),
    time: formatClock(str(d.time), locale),
    room: str(d.room),
    note:
      str(d.note) ||
      (event.kind === "cr_status" || event.kind === "signup_status" ? event.body : ""),
    event_kind: kind ? kind[locale] : "",
  };
}

/** Fills {name} placeholders, then removes empty " · " parts and extra spaces. */
export function fillTemplate(template: string, values: Record<string, string>): string {
  const text = template.replace(/\{(\w+)\}/g, (_, name: string) => values[name] ?? "");
  return text
    .split("·")
    .map((part) => part.replace(/\s+/g, " ").trim())
    .filter((part) => part !== "" && part !== "→")
    .join(" · ")
    .replace(/\s*→\s*$/, "")
    .replace(/^→\s*/, "");
}

const BANGLA_DIGITS = "০১২৩৪৫৬৭৮৯";
const DAY = {
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  bn: ["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহঃ", "শুক্র", "শনি"],
};
const MONTH = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  bn: ["জানু", "ফেব্রু", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টে", "অক্টো", "নভে", "ডিসে"],
};

function digits(text: string, locale: NotificationLocale): string {
  return locale === "bn" ? text.replace(/[0-9]/g, (n) => BANGLA_DIGITS[Number(n)]!) : text;
}

/** "2026-11-22" → "Sun 22 Nov" / "রবি ২২ নভে". */
export function formatDay(iso: string, locale: NotificationLocale): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return "";
  const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  const text = `${DAY[locale][date.getUTCDay()]} ${date.getUTCDate()} ${MONTH[locale][date.getUTCMonth()]}`;
  return digits(text, locale);
}

/** "13:10" → "01:10" as in the department file (Bangla digits in Bangla). */
export function formatClock(time: string, locale: NotificationLocale): string {
  const m = /^(\d{1,2}):(\d{2})/.exec(time);
  if (!m) return "";
  const h = Number(m[1]) % 12 === 0 ? 12 : Number(m[1]) % 12;
  return digits(`${String(h).padStart(2, "0")}:${m[2]}`, locale);
}

function str(v: unknown): string {
  return typeof v === "string" ? v : typeof v === "number" ? String(v) : "";
}

function isText(v: unknown): v is LocalText {
  return (
    !!v &&
    typeof v === "object" &&
    typeof (v as LocalText).en === "string" &&
    typeof (v as LocalText).bn === "string"
  );
}

function isTemplate(v: unknown): v is NotificationTemplate {
  return (
    !!v &&
    typeof v === "object" &&
    isText((v as NotificationTemplate).title) &&
    isText((v as NotificationTemplate).body)
  );
}

/** Which screen a tapped notification opens (N-13; the apps map it to a route). */
export type NotificationTarget = "changes" | "routine" | "academics" | "cr" | "home";

export function notificationTarget(event: Pick<NotificationEventLike, "kind">): NotificationTarget {
  switch (event.kind) {
    case "routine_published":
      return "changes";
    case "class_exception":
      return "routine";
    case "notice":
    case "academic_event":
      return "academics";
    case "cr_status":
      return "cr";
    default:
      return "home";
  }
}

/** Unread count of a list, counting reads saved on the phone but not yet uploaded. */
export function unreadCount(
  list: readonly { id: string; read: boolean }[],
  localReads: ReadonlySet<string>,
): number {
  return list.filter((n) => !n.read && !localReads.has(n.id)).length;
}
