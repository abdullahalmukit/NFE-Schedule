/**
 * Pure helpers for the push-dispatch Edge Function (Expo push for the phone,
 * Web Push for the installable web app). Like texts.ts this file imports
 * nothing, because the function (Deno) imports it directly.
 */

export interface PushTarget {
  token: string;
  kind: "expo" | "webpush" | string;
  locale: string;
}

/** What every push carries: the phone syncs on receipt and opens the right screen on tap. */
export interface PushData {
  sync: true;
  kind: string;
  event_id: string;
  /** Id of the posted row (notice, exception, event) when there is one. */
  id?: string;
}

export function pushData(event: {
  id: string;
  kind: string;
  data?: Record<string, unknown> | null;
}): PushData {
  const ref = event.data?.id;
  return {
    sync: true,
    kind: event.kind,
    event_id: event.id,
    ...(typeof ref === "string" ? { id: ref } : {}),
  };
}

/** Android notification channel created by the phone app. */
export const PUSH_CHANNEL_ID = "default";

export interface ExpoMessage {
  to: string;
  title: string;
  body: string;
  data: PushData;
  sound: "default";
  channelId: string;
  priority: "high";
}

export function expoMessages(
  tokens: readonly string[],
  text: { title: string; body: string },
  data: PushData,
): ExpoMessage[] {
  return tokens.map((to) => ({
    to,
    title: text.title,
    body: text.body,
    data,
    sound: "default",
    channelId: PUSH_CHANNEL_ID,
    priority: "high",
  }));
}

export function chunk<T>(list: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/** One Expo push ticket (https://docs.expo.dev/push-notifications/sending-notifications/). */
export interface ExpoTicket {
  status: "ok" | "error";
  message?: string;
  details?: { error?: string };
}

/** Tokens Expo says no longer exist (app removed or token replaced); tickets are in message order. */
export function deadExpoTokens(
  messages: readonly { to: string }[],
  tickets: readonly ExpoTicket[],
): string[] {
  return tickets.flatMap((t, i) =>
    t.status === "error" && t.details?.error === "DeviceNotRegistered" && messages[i]
      ? [messages[i]!.to]
      : [],
  );
}

/** Splits targets by kind and language; unknown languages count as English. */
export function groupTargets(
  targets: readonly PushTarget[],
): { kind: "expo" | "webpush"; locale: "en" | "bn"; tokens: string[] }[] {
  const groups = new Map<
    string,
    { kind: "expo" | "webpush"; locale: "en" | "bn"; tokens: string[] }
  >();
  for (const t of targets) {
    if (t.kind !== "expo" && t.kind !== "webpush") continue;
    const locale = t.locale === "bn" ? "bn" : "en";
    const key = `${t.kind}|${locale}`;
    const g = groups.get(key) ?? { kind: t.kind, locale, tokens: [] };
    if (!g.tokens.includes(t.token)) g.tokens.push(t.token);
    groups.set(key, g);
  }
  return [...groups.values()];
}
