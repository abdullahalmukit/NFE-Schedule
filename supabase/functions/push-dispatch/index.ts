/**
 * push-dispatch (docs/ARCHITECTURE.md §3.2; NT-2). Called by the database:
 * the trigger on notification_events sends {event_id}, the retry job every
 * 5 minutes sends {retry: true}. Both carry the shared secret header.
 *
 * For each event taken (claim_notification_events): find the recipients'
 * devices with their language (event_push_targets), build the text in that
 * language from notifications.templates, send Expo pushes in batches of 100
 * and Web Push to browsers, remove devices that no longer exist, then record
 * dispatched_at and dispatch_log.
 *
 * Secrets: PUSH_DISPATCH_SECRET (required), EXPO_ACCESS_TOKEN (optional),
 * VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY / VAPID_SUBJECT (Web Push).
 * SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
 * Deploy: supabase functions deploy push-dispatch --no-verify-jwt
 */
import { createClient } from "npm:@supabase/supabase-js@2";
import {
  mergeTemplates,
  renderNotification,
  type NotificationEventLike,
  type NotificationTemplates,
} from "../../../packages/core/src/notifications/texts.ts";
import {
  chunk,
  deadExpoTokens,
  expoMessages,
  groupTargets,
  pushData,
  type ExpoTicket,
  type PushTarget,
} from "../../../packages/core/src/notifications/push.ts";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const MAX_ATTEMPTS = 5;

const env = (name: string) => Deno.env.get(name) ?? "";
const supabase = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
  auth: { persistSession: false, autoRefreshToken: false },
});

interface EventRow extends NotificationEventLike {
  id: string;
  dispatch_attempts: number;
}

interface DispatchLog {
  devices: number;
  expo: { sent: number; failed: number };
  webpush: { sent: number; failed: number };
  removed: number;
  errors: string[];
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const secret = env("PUSH_DISPATCH_SECRET");
  if (!secret || req.headers.get("x-dispatch-secret") !== secret) {
    return json({ error: "Not allowed" }, 401);
  }
  const body = (await req.json().catch(() => ({}))) as { event_id?: unknown };
  const eventId = typeof body.event_id === "string" ? body.event_id : null;

  const { data: events, error } = await supabase.rpc("claim_notification_events", {
    p_event: eventId,
    p_limit: 20,
  });
  if (error) return json({ error: error.message }, 500);

  const { data: setting } = await supabase
    .from("app_settings")
    .select("value")
    .eq("key", "notifications.templates")
    .maybeSingle();
  const templates = mergeTemplates(setting?.value);

  const results: Record<string, DispatchLog | string> = {};
  for (const event of (events ?? []) as EventRow[]) {
    try {
      results[event.id] = await dispatch(event, templates);
    } catch (e) {
      // Left unsent: the retry job takes it again after 5 minutes.
      results[event.id] = String(e);
    }
  }
  return json({ events: results });
});

async function dispatch(event: EventRow, templates: NotificationTemplates): Promise<DispatchLog> {
  const { data: targets, error } = await supabase.rpc("event_push_targets", {
    p_event: event.id,
  });
  if (error) throw new Error(error.message);

  const log: DispatchLog = {
    devices: (targets ?? []).length,
    expo: { sent: 0, failed: 0 },
    webpush: { sent: 0, failed: 0 },
    removed: 0,
    errors: [],
  };
  const dead: string[] = [];
  const data = pushData(event);
  let networkFailed = false;

  for (const group of groupTargets((targets ?? []) as PushTarget[])) {
    const text = renderNotification(event, group.locale, templates);
    if (group.kind === "expo") {
      for (const batch of chunk(expoMessages(group.tokens, text, data), 100)) {
        try {
          const res = await fetch(EXPO_PUSH_URL, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
              ...(env("EXPO_ACCESS_TOKEN")
                ? { Authorization: `Bearer ${env("EXPO_ACCESS_TOKEN")}` }
                : {}),
            },
            body: JSON.stringify(batch),
          });
          if (!res.ok) {
            networkFailed = true;
            log.expo.failed += batch.length;
            log.errors.push(`expo ${res.status}`);
            continue;
          }
          const tickets = ((await res.json()) as { data?: ExpoTicket[] }).data ?? [];
          dead.push(...deadExpoTokens(batch, tickets));
          for (const t of tickets) {
            if (t.status === "ok") log.expo.sent++;
            else log.expo.failed++;
          }
        } catch (e) {
          networkFailed = true;
          log.expo.failed += batch.length;
          log.errors.push(`expo ${String(e)}`);
        }
      }
    } else {
      await sendWebPush(group.tokens, { ...text, data }, log, dead);
    }
  }

  if (dead.length) {
    await supabase.from("push_tokens").delete().in("token", dead);
    log.removed = dead.length;
  }

  // Nothing went out because Expo could not be reached: leave it for the retry job.
  const nothingSent = log.expo.sent + log.webpush.sent === 0;
  if (networkFailed && nothingSent && event.dispatch_attempts < MAX_ATTEMPTS) {
    await supabase.from("notification_events").update({ dispatch_log: log }).eq("id", event.id);
    return log;
  }
  await supabase
    .from("notification_events")
    .update({ dispatched_at: new Date().toISOString(), dispatch_log: log })
    .eq("id", event.id);
  return log;
}

/** Web Push to browser subscriptions (the token is the subscription JSON). */
async function sendWebPush(
  tokens: string[],
  payload: { title: string; body: string; data: unknown },
  log: DispatchLog,
  dead: string[],
): Promise<void> {
  const publicKey = env("VAPID_PUBLIC_KEY");
  const privateKey = env("VAPID_PRIVATE_KEY");
  const subject = env("VAPID_SUBJECT"); // "mailto:<department email>"
  if (!publicKey || !privateKey || !subject) {
    log.webpush.failed += tokens.length;
    log.errors.push("webpush: VAPID secrets not set");
    return;
  }
  // Loaded only when a browser subscription exists.
  const { default: webpush } = await import("npm:web-push@3.6.7");
  webpush.setVapidDetails(subject, publicKey, privateKey);
  for (const token of tokens) {
    try {
      await webpush.sendNotification(JSON.parse(token), JSON.stringify(payload), { TTL: 86400 });
      log.webpush.sent++;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) dead.push(token);
      log.webpush.failed++;
      if (log.errors.length < 10) log.errors.push(`webpush ${status ?? String(e)}`);
    }
  }
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
