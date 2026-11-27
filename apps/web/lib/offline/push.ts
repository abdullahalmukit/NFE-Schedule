/**
 * Web Push for the PWA (NT-2): subscribe this browser with the VAPID public
 * key and save the subscription as a `webpush` token for the account that is
 * signed in (or for a guest). On iPhone this works from the Home Screen app
 * (iOS 16.4+).
 */
import { createClient } from "../supabase/client";

const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
const BUILD_ID = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";

export type PushState = "unsupported" | "ios-needs-install" | "blocked" | "off" | "on";

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
export const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export async function pushState(): Promise<PushState> {
  if (!VAPID || !("serviceWorker" in navigator)) return "unsupported";
  if (!("PushManager" in window) || !("Notification" in window)) {
    return isIos() && !isStandalone() ? "ios-needs-install" : "unsupported";
  }
  if (Notification.permission === "denied") return "blocked";
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === "granted" ? "on" : "off";
}

async function save(sub: PushSubscription): Promise<void> {
  const { error } = await createClient().rpc("register_push_token", {
    p_token: JSON.stringify(sub.toJSON()),
    p_kind: "webpush",
    p_platform: "web",
    p_app_version: BUILD_ID,
  });
  if (error) throw error;
}

/** Ask for permission, subscribe and save the subscription. */
export async function turnOnPush(): Promise<PushState> {
  if ((await Notification.requestPermission()) !== "granted") return "blocked";
  const reg = await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(VAPID),
    }));
  await save(sub);
  return "on";
}

/**
 * After a sign-in or sign-out in this browser: move the existing subscription
 * to the account now looking (`register_push_token` re-links the token).
 */
export async function relinkPush(): Promise<void> {
  try {
    if (!VAPID || !("serviceWorker" in navigator) || Notification.permission !== "granted") return;
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) await save(sub);
  } catch {
    // Offline or not supported: tried again on the next account change.
  }
}
