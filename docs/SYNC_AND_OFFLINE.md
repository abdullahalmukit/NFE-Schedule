# Sync and offline (SYNC-1 … SYNC-5)

## 1. Principle

The phone app never renders from the network. Every screen reads the local SQLite database; the sync engine is the only code that talks to Supabase for reading. So the app opens instantly, works on campus without data, and shows the same thing online and offline.

## 2. Server side

- Every synced table has `updated_at`, `deleted_at`, `sync_version`. A trigger sets `sync_version = nextval('sync_seq')` on every insert and update; rows are never hard-deleted (`deleted_at` is set instead).
- `rpc('sync_pull', { p_since })` returns `{ server_version, me, <table>: [...rows changed after p_since] }` for every table in its list, filtered by row-level security (it runs as the caller). Guests get public tables; signed-in users also get their own extra courses, attendance and notes.
- The full published routine (≈ 600 rows) is included, so any section's routine works offline (RT-4).

## 3. Phone side (`apps/mobile/src/sync`)

Local database: `expo-sqlite`. Every synced row is stored as JSON in one `rows` table keyed by (server table, row key) — no ORM and no local migrations when the server adds a column; screens load the tables they need (`useTables`) and compute with the shared `@nfe/core` functions (the whole data set is a few thousand rows). The engine itself (`syncOnce`, `createSyncRunner`, `splitPull`, `freshness`) is in `packages/core/src/sync/engine.ts` with tests; `apps/mobile/src/sync/` only adds the SQLite store, the Supabase remote, the outbox writer, triggers and the label. Local-only tables:

| Table | Purpose |
|---|---|
| `sync_state` | `server_version`, `last_success_at`, `last_error` |
| `outbox` | queued writes: `id, table, op (upsert / delete), payload, created_at, attempts, last_error` |
| `kv` | cached settings snapshot, chosen theme, language (a guest's language lives only here; signed-in users' language is `profiles.locale`) |

**Pull** (`pull()`):
1. Read `server_version` (0 on first run).
2. `rpc('sync_pull', { p_since })`.
3. In one SQLite transaction: upsert every row; delete rows whose `deleted_at` is set; replace `me`; save new `server_version` and `last_success_at`. Transactions on the phone run one at a time through one queue (`transaction()` in `apps/mobile/src/sync/db.ts`): expo-sqlite shares one connection, and a reset or offline write starting while a pull saves used to fail with "cannot start a transaction within a transaction".
4. Emit a "data changed" event; screens re-query.

First run downloads everything (a few hundred KB). A full re-sync (reset `server_version` to 0) runs when the app's local schema version changes, from Settings → "Re-download data", or when the server reports a newer schema (`app_settings.sync.schema_version`). Every clear of the local data (another account or a guest on the phone, a re-download) raises an in-memory epoch; a pull that began before the clear is thrown away and the runner downloads everything again, also for a trigger that was waiting on that sync (`createSyncRunner`).

**Push** (`pushOutbox()`): runs before every pull while online. Items are sent in creation order with `upsert` on the row's client-generated UUID, so retries are safe. On success the item is removed; on a permission or validation error it is dropped and the user sees a toast; on network error it stays and is retried with backoff.

Offline-capable writes: attendance marks, notes, extra courses, notification read state (kept on the phone and sent with `mark_notifications_read` on the next fetch, not through the outbox), language / theme. Online-only actions (button disabled with "Needs internet"): posting notices, academic events, class exceptions, CR application, section change (needs server validation), anything in admin.

Conflicts: personal rows have one writer (the owner), so last write wins by `updated_at`. Shared rows are never written offline.

**Triggers** (SYNC-2): app start; app returns to foreground (AppState) if the last sync was over 2 minutes ago; network regained (NetInfo); push received (`data.sync = true`; while the app is open or when the push is tapped — a background sync on receipt is not set up yet); pull-to-refresh on Home and Routine; `expo-background-task` every `app_settings.sync.background_minutes` (Android best effort).

**Freshness** (SYNC-4): Home and Routine show "Updated 5 min ago" from `sync_state.last_success_at`; "Offline · showing data from 9:12 AM" when the last attempt failed.

## 4. Settings and feature flags on the phone

`app_settings`, `feature_flags`, `i18n_overrides` are synced like any table. `packages/core/settings` parses each key with its zod schema and falls back to the built-in default when a value is missing or invalid, so a bad admin edit cannot break the app. A feature flag hides its screen or button when `enabled = false`, when the user's role is not listed, or when `min_app_version` is higher than the running app.

## 5. Reminders and widget

Local class reminders are scheduled with `expo-notifications` after every successful pull (cancel all, schedule the next 7 days from the computed routine). The Android widget reads the same local data and refreshes after each pull.

On Android the reminder is the app's own class card (local native module `apps/mobile/modules/class-alerts`, list from core `classAlerts`): the chosen minutes before a class an "upcoming" card with a countdown chip, at the start the live card ("class in progress", progress bar, time-left chip) until the class ends. The app saves the next 7 days' classes on the phone; the native side shows what is due and sets one alarm for the next change (every minute while a class runs; boot, app update and clock changes set it again), so it works offline with the app closed. A swiped-away card stays away. Reminder choice "Off" turns both cards off. Builds without the module (iOS, older APKs) keep the plain notification.

## 6. Web / PWA (SYNC-5)

- The student web pages use the same sync engine as the phone (`createSyncRunner` from `@nfe/core`), with the rows, sync state and outbox kept in the browser's IndexedDB (`apps/web/lib/offline/`). Pages read only local data and compute with the shared `@nfe/core` functions, so the web shows exactly what the phone shows, and the last data shows offline. Triggers: page load, the tab regaining focus, the network coming back, pull-to-refresh button.
- Service worker (`apps/web/public/sw.js`, hand-written, no build step): keeps the app shell (student pages, `/_next/static` files, icons) so the pages open offline, answers page loads network-first with the cached copy as fallback, and handles Web Push (`push`, `notificationclick`). Data never goes through the service worker cache: it lives in IndexedDB.
- The student PWA on iPhone uses the same pages; push needs iOS 16.4+ and "Add to Home Screen".
