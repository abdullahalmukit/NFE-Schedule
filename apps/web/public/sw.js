/*
 * Service worker of the student web app (SYNC-5, UPD-4, NT-2).
 * - Keeps the app shell so the student pages open offline: page loads go to
 *   the network first and fall back to the saved copy; built files
 *   (/_next/static) and icons come from the cache first; the manifest from
 *   the network first.
 * - Data never goes through here: it lives in IndexedDB (lib/offline).
 * - A new deployment registers this file with a new `?v=`; the new worker
 *   waits until the user taps "Reload" (message SKIP_WAITING), so nothing is
 *   cut off mid-form.
 * - Shows Web Push notifications sent by the push-dispatch Edge Function.
 */
const VERSION = new URL(self.location.href).searchParams.get("v") || "dev";
const SHELL_CACHE = `nfe-shell-${VERSION}`;
const SHELL = ["/", "/routine", "/manifest.webmanifest", "/icons/icon-192.png"];
/** Pages that are never kept: admin, sign-in callbacks, API. */
const SKIP = [/^\/admin/, /^\/api\//, /^\/auth\//, /^\/dev\//];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) =>
      // One missing page must not stop the install.
      Promise.all(SHELL.map((url) => cache.add(url).catch(() => undefined))),
    ),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("nfe-shell-") && k !== SHELL_CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (SKIP.some((re) => re.test(url.pathname))) return;

  if (req.mode === "navigate") {
    event.respondWith(networkFirst(req));
    return;
  }
  // The manifest from the network first: an install must see the newest icons.
  if (url.pathname === "/manifest.webmanifest") {
    event.respondWith(networkFirst(req));
    return;
  }
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(req));
  }
});

async function networkFirst(req) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const res = await fetch(req);
    if (res.ok && res.type === "basic") cache.put(req, res.clone());
    return res;
  } catch {
    return (
      (await cache.match(req, { ignoreSearch: true })) ||
      (await cache.match("/")) ||
      new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain" } })
    );
  }
}

async function cacheFirst(req) {
  const cache = await caches.open(SHELL_CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}

/** Where a notification opens, by event kind (same targets as the phone). */
function targetOf(kind) {
  switch (kind) {
    case "routine_published":
    case "class_exception":
      return "/routine";
    default:
      return "/";
  }
}

self.addEventListener("push", (event) => {
  let payload = { title: "NFE Schedule", body: "", data: {} };
  try {
    payload = event.data ? event.data.json() : payload;
  } catch {
    payload = { ...payload, body: event.data ? event.data.text() : "" };
  }
  const data = payload.data || {};
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(payload.title, {
        body: payload.body,
        icon: "/icons/icon-192.png",
        // Android shows the badge as a white silhouette: the mark alone.
        badge: "/icons/badge-96.png",
        // Same post again (edited, re-sent) replaces its notification instead of stacking.
        tag: data.event_id ? String(data.event_id) : undefined,
        data,
      }),
      // Open pages sync at once (student-context), so the change shows without a reload.
      self.clients
        .matchAll({ type: "window", includeUncontrolled: true })
        .then((list) => list.forEach((c) => c.postMessage({ type: "PUSH", kind: data.kind }))),
    ]),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = targetOf(event.notification.data && event.notification.data.kind);
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (new URL(c.url).origin === self.location.origin && "focus" in c) {
          c.navigate(path);
          return c.focus();
        }
      }
      return self.clients.openWindow(path);
    }),
  );
});
