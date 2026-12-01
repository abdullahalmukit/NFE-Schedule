# Architecture

## 1. Overview

```
 Phone app (Expo)            Web app + PWA + Admin (Next.js on Vercel)
 local SQLite  ──sync──┐      │  server routes: imports, publish, cron
                       ▼      ▼
                 Supabase (cloud project)
                 ├─ Postgres + row-level security + SQL functions
                 ├─ Auth (Google, DIU domain hook)
                 ├─ Storage (imports, routine-files, faculty-photos, app-releases, branding)
                 └─ Edge Function push-dispatch ──► Expo push (Android/iOS) / Web Push (PWA)
```

There is no separate API server. Clients talk to Supabase directly with the anon key and the user's session; row-level security decides what each person may read or write. Work that needs the service-role key or heavy parsing runs in Next.js route handlers on Vercel (Node.js runtime). Pushes are sent by one Supabase Edge Function.

The database lives only in the cloud Supabase project. Local Docker Supabase (`supabase start`) is not used; migrations are pushed to the linked cloud project.

## 2. Repository layout

```
nfe-schedule/
├─ apps/
│  ├─ web/            Next.js (App Router, TypeScript)
│  │  ├─ app/(student)/        public + student PWA: /, /routine, /academics, /rooms, /menu, /s/[section]
│  │  ├─ app/admin/            admin panel: /admin/routine, /admin/courses, /admin/faculty, ...
│  │  ├─ app/api/admin/import/ route handlers: parse, preview, apply, presets, template (Node runtime)
│  │  ├─ app/api/admin/routine/publish
│  │  ├─ app/api/cron/daily    Vercel cron -> rpc daily_maintenance
│  │  └─ public/sw.js          service worker (app shell + data cache, web push)
│  └─ mobile/         Expo (expo-router, TypeScript)
│     ├─ app/(tabs)/           home, routine, academics, rooms, menu
│     ├─ src/db/               expo-sqlite + drizzle schema and migrations (mirror of synced tables)
│     ├─ src/sync/             sync engine (pull, outbox push, triggers)
│     └─ src/updates/          EAS Update check + app_releases check
├─ packages/
│  ├─ core/           shared, platform-free TypeScript
│  │  ├─ routine/compute.ts     personal routine for a date (RT-1)
│  │  ├─ routine/version.ts     version in effect for a date
│  │  ├─ settings/schema.ts     zod schema per app_settings key + defaults
│  │  ├─ i18n/{en,bn}.ts        strings; overrides from i18n_overrides
│  │  ├─ types/database.ts      generated: supabase gen types typescript
│  │  └─ format/                times ("01:10" ↔ 13:10), Bangla digits, course colour hash
│  ├─ parser/         file parsing (Node runtime only)
│  │  ├─ docx/                  zip + Word table reader (no dependencies) — done
│  │  ├─ routine/               routine parser, clash check, version diff — done, tested
│  │  └─ master/                faculty / course import: csv, xlsx, json, docx, doc, pdf
│  └─ ui/             design tokens (design/tokens.json) -> Tailwind theme CSS + RN theme; web and native components; icons
├─ supabase/
│  ├─ migrations/     SQL, applied with `supabase db push`
│  └─ functions/push-dispatch/
├─ fixtures/          real routine file + expected parse
├─ templates/         faculty / course import templates
├─ design/            logo, mockups, tokens
└─ docs/
```

Tooling: pnpm workspaces, TypeScript strict, Vitest, ESLint, Prettier. UI: Tailwind CSS v4 on web (shadcn/ui primitives added when admin dialogs and tables need them), React Native `StyleSheet` with the shared theme on mobile; both fed by `packages/ui`. Data on web: `@supabase/ssr` + TanStack Query. Icons: lucide (web) / lucide-react-native.

## 3. Main flows

### 3.1 Routine import → publish

1. Admin picks the semester, the version label and the .docx on `/admin/routine/import`. The browser uploads it straight to Storage `imports/<runId>/<file>` (avoids Vercel's 4.5 MB request limit).
2. Browser calls `POST /api/admin/import/routine/parse {runId, fileName, semesterId, label}`. The route checks the routine area with the caller's session, creates the `import_runs` row, runs `parseRoutineDocx(file, rules)` with `app_settings.parser.routine` (read with the service role: the setting is private) and stores the parse in `import_runs.result.parsed` (`status = parsed`). Lab-group renames chosen in the semester's previous import are carried over.
3. The review screen (mockup 8, `/admin/routine/import?run=<id>`) builds the review on every load with `buildRoutineReview` (`packages/core/routine/import-review.ts`) from the stored parse and the current database (read with the service role, because the faculty table is admin-only per area): stats, teachers and courses without details, batches with New / Graduating tags, checks, warnings, problems, rollover suggestions, class times. Decisions (`POST …/decide`) go to `result.overrides`; teacher and course details (`POST …/details`) are saved to master data at once through `apply_master_import` (faculty / courses area).
4. `POST /api/admin/import/routine/apply {runId}` rebuilds the review, refuses while anything blocks it, copies the file to `routine-files/<semester>/<label>.docx` and calls `apply_routine_import(run, plan)`: one transaction creates the departments, courses, teachers, batches, sections, lab groups, buildings, rooms and (when needed) the semester's time slots the file uses, then a **draft** `routine_versions` row and its `class_slots`. The function is security definer and checks the routine area itself, so a routine admin does not need the batches, rooms, courses or faculty areas; one draft per semester.
5. The publish page (server action `publishVersion`) recomputes the diff against the version in effect, maps affected "263-B" / "263-B/B2" keys to ids (`affectedIds`) and calls `rpc publish_routine_version(version, effectiveFrom, notify, sections, labGroups, summary, graduate)`.

Manual edits (ADM-RT-5) skip steps 1–4: the editor creates a draft version copied from the version in effect, edits its `class_slots` directly (RLS: admin area `routine`), runs `detectClashes` live in the browser, then uses the same publish route.

### 3.2 Notifications

1. Inserts into `class_exceptions`, `notices`, `academic_events`, and the publish / CR functions create one `notification_events` row with a `target`.
2. The trigger `dispatch_push` on `notification_events` calls the Edge Function `push-dispatch` through `pg_net` (`call_push_dispatch`), with the URL and a shared secret read from Supabase Vault (`push_dispatch_url`, `push_dispatch_secret`); until both exist nothing is called. The `pg_cron` job `push-dispatch-retry` (every 5 minutes) asks the function to retry events whose `dispatched_at` is still null (at most 5 attempts, within 2 days).
3. `push-dispatch` (`supabase/functions/push-dispatch`, service role) takes events with `claim_notification_events` (an event taken in the last 5 minutes is skipped, so trigger and retry never send twice), gets the devices of `event_recipients(event_id)` with each reader's language from `event_push_targets` (the author is skipped; guest devices get department-wide events), builds the title and text in that language from `notifications.templates` (`packages/core/src/notifications/texts.ts`, imported directly by the function), sends Expo pushes in batches of 100 and Web Push to browser subscriptions, removes devices Expo or the browser no longer knows, then sets `dispatched_at` and `dispatch_log`. If Expo could not be reached at all, the event stays unsent for the retry job.
4. Every push carries `data: {sync: true, kind, event_id, id}` so the phone syncs immediately on receipt and opens the related screen on tap (`notificationTarget`).
5. Phone (`apps/mobile/src/notifications/`): after sign-in (or as a guest) the app asks for permission, gets the Expo token and calls `register_push_token`; sign-out calls `unregister_push_token` first. N-13 (`app/notifications.tsx`) shows `my_notifications` rendered with the same templates; the list is saved on the phone for offline use and reads made offline are sent (`mark_notifications_read`) on the next fetch. The Home bell shows a dot while anything is unread.
6. Web Push: the function sends to `push_tokens` of kind `webpush` (the subscription JSON). The browser subscribes from the web Home card ("Turn on notifications", `apps/web/lib/offline/push.ts`) with `NEXT_PUBLIC_VAPID_PUBLIC_KEY`; when another account signs in in that browser the subscription is re-linked to it. The service worker shows the notification and opens the related page.

### 3.3 Sync — see `docs/SYNC_AND_OFFLINE.md`.

### 3.4 App updates — see `docs/APP_UPDATES.md`.

### 3.6 Admin panel shell (`apps/web/app/admin/`)

- `layout.tsx` checks the signed-in user's own `admin_permissions` row (`lib/admin.ts`); no areas → "No admin access". `admin-shell.tsx` draws the side menu (groups from `adminNavGroups()` in `packages/core/admin/access.ts`, only the admin's areas; Admins and Audit log only for the main admin), its icon-rail state (cookie `nfe-admin-nav`, read by the layout so the first paint is right), the drawer on small screens and the top bar; the active link is the longest matching path (`lib/admin-nav.ts`). Hiding links is convenience only: every function and table checks the area again in the database.
- Pages: A-0 dashboard (`admin_dashboard()` counts), A-17 Admins (server actions → `invite_admin` / `set_admin_areas` / `revoke_admin` / `cancel_admin_invite` / `transfer_main_admin`), A-18 Audit log (filters, before / after per field). Sections built by later branches show a "coming" page from `admin/[section]`; a real page at `admin/<section>` replaces it.
- Settings (A-16) and the calendar (A-12): forms built from `SETTINGS` in `packages/core/settings/schema.ts`; feature flags, text overrides (applied on the web at once, on phones after sync), semesters and time slots (routine area), calendar days (calendar area). The Settings link shows for the settings, routine or calendar area; its side menu lists only the pages the admin may open.
- Master data (A-6, A-8, A-9): Courses, Faculty (+ Departments tab), Batches with sections and lab groups, Rooms with buildings. Server actions validate with the zod forms in `packages/core/master/forms.ts` and write as the admin (RLS decides); nothing is deleted, only archived. Teacher photos go from the browser straight to the public `faculty-photos` bucket (`<faculty id>.<ext>`, faculty area), then the path is stored. Empty room floors are filled in by `room.floor_rule`.
- Routine views and exceptions (A-4, A-5): `/admin/routine/views` shows the version in effect of the active semester by teacher (week grid and load table: classes, labs, sections per week, `teacherLoads`), by room (week grid) and as free rooms per slot for a day (`freeRooms`, merged cells count on every slot they cover; one-off changes are not counted). `/admin/routine/exceptions` lists upcoming or past exceptions and adds one for any section: pick section and date, then the class of the version in effect on that date (its weekday must match) and the kind of change, validated with `classExceptionForm` (`packages/core/routine/exceptions.ts`, shared with the CR form later). RLS (`can_post_to_section` includes the routine area) and the `notify_exception` trigger do the rest; withdrawing sets `deleted_at`.
- Faculty / course import (A-7): Courses and Faculty have "Import from a file" (→ `/admin/<kind>/import`) and template downloads (CSV, Excel, JSON). The flow is in `MASTER_DATA_IMPORT.md`; readers live in `@nfe/parser/master` (server only), matching and preview in `packages/core/master/import.ts`, the write in the SQL function `apply_master_import` (security invoker, so RLS and the audit triggers apply).
- Opening the panel (and every sign-in) calls `claim_main_admin()`, so a main admin whose email was set after they signed up gets the role.

### 3.7 Empty rooms on the phone (RM-1, RM-2)

- `packages/core/src/routine/rooms.ts`: `roomUsesOn(data, date, batchOf)` lists who uses each room on a date — the version in effect plus the posted class changes (a cancelled or moved class frees its room; a room change, a class moved here or a makeup takes one; a holiday frees the rooms of the batches it applies to). `freeRoomIds` checks time overlap, so a makeup at a custom time counts too. `roomTimeline` gives N-9 its classes and free stretches (free slots in a row join across the lunch break). The post form (N-6) still uses the simpler `freeRoomsAt`.
- Screen 6 (`app/(tabs)/rooms.tsx`): day chips are the working days from `week`, each on its next date from today; the slot starts at the running or next slot today (`defaultSlotId`) and stays when the day changes. List view = room cards; table view (`src/rooms/room-table.tsx`) = rooms × the day's slots. Guests see it only while `guest.access.rooms` is on. Everything is local, so it works offline.
- N-9 (`app/room/[id].tsx`, `?date=`): building, number, floor, type, capacity; that day's timeline; this week's classes. Opened from Empty rooms, the class sheet, the daily routine and search.

### 3.8 Menu, settings and extra courses on the phone (ME-1, ME-7, ME-8)

- Screen 7 (`app/(tabs)/menu.tsx`): profile card (Edit → `app/profile.tsx`, the user's own `full_name`, online, checked with `profileForm`), tiles (faculty directory, CR list → the CR contact sheet of the own section, notes and attendance say "Coming soon" until `attendance-notes`), "My schedule" (extra courses, change class, calendar → Settings), reminders (current choice → Settings), Settings, then Apply as CR, My CR sections, language, theme, about.
- N-14 (`app/settings.tsx`): theme (system / dark / light, kept on the phone in secure-store `nfe.theme` by `src/lib/theme-pref.tsx`, read before the splash screen hides), language (`auth.changeLocale`: `profiles.locale` when signed in, the device for guests), offline data size (`localDataBytes`) and "Re-download data" (`resetData` + sync; the outbox is kept), class reminders (`src/reminders/`: choice in secure-store `nfe.reminders`, `rescheduleReminders` after every successful pull from `src/sync/runner.ts`, identifiers `reminder:<class>@<date>`, channel `reminders`), calendar export (`.ics` from `routineIcs` in `@nfe/core`, written to the cache folder and shared with expo-sharing; Google Calendar import page), version and build number with "Check for updates" (`src/updates/`), sign out. The web Settings page downloads the same `.ics`; reminders are phone-only.
- N-10 (`app/extra-courses.tsx`): `offeredCourseIds` and `courseOfferings` (`packages/core/src/routine/extra.ts`) list the courses of the routine in effect and the other sections teaching one, with times and lab groups; a section with lab-group sessions needs a lab group (`extraEnrolmentRow`). The row is written through the outbox, so adding and removing work offline; `routineFor` picks the classes up through `Student.extra`.

### 3.9 Attendance and notes on the phone (ME-2, ME-3)

- `packages/core/src/personal/attendance.ts`: a mark belongs to a class (`class_slot_id`, or `exception_id` for a makeup) and a date. `attendance_unique` ignores `deleted_at`, so `attendanceId(user, class, date)` gives one fixed id per class and date: removing a mark is a soft delete and marking again upserts the same row. `canMark` allows only the student's own classes (own section and lab group, or extra courses) that took place and are not in the future. `pastClasses` walks `routineFor` from the semester start to today (cancelled classes left out); `courseAttendance` counts attended, missed and unmarked per course (percent = attended / marked).
- N-11 (`app/attendance/index.tsx`, `app/attendance/[course].tsx`): per-course bars (amber below 75 %), then the course's past classes with Attended / Missed (tap again to clear). The class sheet (N-3) shows the same buttons. Marks are written through the outbox, so they work offline.
- N-12 (`app/notes/index.tsx`, `app/notes/[id].tsx`): notes filtered by course chips (the student's courses from `studentCourseIds`, plus General); the editor checks `noteForm` (a title or some text) and saves through the outbox; delete is a soft delete. RLS keeps both tables private to their owner — admins cannot read them.

### 3.10 Student web pages and PWA (SYNC-5, UPD-4)

- `app/(student)/` (layout reads `getAppState` once; sign-in → `/sign-in`, disabled → `/pending`): the student screens in a 480 px column with the bottom nav from `nav.tabs` (only tabs with a web page are shown). Pages are client components that read the browser's local data, like the phone: `lib/offline/` holds the IndexedDB store, the sync runner (`createSyncRunner` + `supabaseSyncRemote` from `@nfe/core`), the outbox and the hooks (`useTables`, `useSettings`, `useMe`, `useRoutineData` → `buildRoutineLocal`). `StudentProvider` runs the sync on load, when the tab comes back and when the network returns, and clears the data when another account uses the browser.
- Pages: Home (mockup 2), Routine (daily / weekly, `?section=&lab=`, `?date=`, `?view=weekly`, class sheet N-3 with attendance marks), Choose class (screen 1, `?change=1` / `?view=1`), Search (N-4), Teacher (4), Course (N-5), Room (N-9), What changed (N-16), Academics (5, with the CR contact sheet), Empty rooms (6, list and table), Notifications (N-13, `my_notifications`, kept in IndexedDB, reads sent later when offline), Menu (7), Settings (N-14: theme in the `nfe-theme` cookie so the server renders the right colours, language, install and notifications, offline data, version, sign out), Profile, Faculty directory, Extra courses (N-10), Attendance (N-11), Notes (N-12). Shared pieces are in `app/(student)/_components/` (sheet, page header, detail rows, week list, class sheet …). Posting (N-6) and applying as CR (N-7) stay on the phone for now.
- Service worker `public/sw.js` (registered in production only, as `/sw.js?v=<build id>`): keeps the app shell, network-first for pages with the saved copy offline, cache-first for `/_next/static`, icons and the manifest; Web Push. A new deployment installs a new worker that waits; the banner "A new version is available — Reload" (`/api/version` differs from the page's `NEXT_PUBLIC_BUILD_ID`, or a worker is waiting) sends `SKIP_WAITING` and reloads.
- `app/manifest.ts` → `/manifest.webmanifest` (standalone, icons from `public/icons`).

### 3.5 Sign-in (AUTH-1…3, AUTH-6, AUTH-8, AUTH-9)

- **Who may register** is decided only on the server: the "Before User Created" hook (`hook_before_user_created`) applies `auth.signup` (restricted domains or any email, blocked emails; invited people always allowed). The apps read the public `auth.signup` setting just to show the right buttons, the domain hint and the admin's rejection message in Bangla or English (`packages/core/settings/auth-signup.ts`).
- **Web, Google button** (when `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is set): Google's own button (Google Identity Services, `app/sign-in/google-button.tsx`) → ID token with a hashed nonce → `signInWithIdToken` (same as the phone) → `/auth/next`. Google's account chooser then names the site, not the Supabase address. Needs the site in the Web client's "Authorized JavaScript origins". A link under the button, and Google's script failing to load, fall back to the redirect sign-in below.
- **Web, redirect** (no client id, or the fallback): "Continue with Google" → `signInWithOAuth` (with Google's `hd` hint when exactly one domain is allowed) → Supabase → `/auth/callback` (code exchange; a refused sign-up comes back as `?error_description=` and is shown on `/sign-in`) → `/auth/next` sends the user by account state. Email code (when `email_otp` is on): `signInWithOtp` + `verifyOtp`.
- **Phone:** native Google account picker (`@react-native-google-signin/google-signin`, configured with the **Web** client ID) → ID token → `signInWithIdToken`. Needs a development or release build; Expo Go cannot load the native module. On Android no config plugin is needed; for iOS add the plugin with `iosUrlScheme` once an iOS OAuth client exists.
- **Account state → screen** (`authStage` in `packages/core`): no session → N-1; guest → app with public data only; `pending` → N-17 (re-checks every 30 s and on focus until push arrives); `disabled` → N-17 not-active variant; `active` / `alumni` → app.
- **Guest mode (AUTH-2):** web cookie `nfe-guest`; phone secure-store key `nfe.guest`. Row-level security, not the UI, limits what guests read.
- **First sign-in** creates the profile (`handle_new_user`): main admin by `auth.main_admin_email` (AUTH-3), faculty account linked by email (AUTH-6), invited admins / CRs / faculty active at once, everyone else active or pending per `auto_register` (AUTH-8). Language: new profiles get `i18n.default_locale`.

## 4. Security model

- Row-level security on every table (`supabase/migrations/..._security.sql`). Helpers: `has_admin_area(area)`, `is_main_admin()`, `is_cr_of(section)`, `teaches_section(section)`, `can_post_to_section(section)`.
- Faculty base table is admin-only; everyone reads `faculty_public` (guests) or `faculty_directory` (signed in, contacts filtered by each teacher's `contact_visibility`).
- Attendance, notes, extra courses: readable only by their owner — not by admins.
- Students cannot change their own account type, status, faculty link or email (trigger `guard_profile_update`); teachers can change only their contact fields (`guard_faculty_self_update`).
- Service-role key: only in Vercel server environment and Edge Function secrets. Never in `NEXT_PUBLIC_*` or Expo `EXPO_PUBLIC_*` variables.
- Supabase clients: web `apps/web/lib/supabase/client.ts` (browser), `server.ts` (server, user's session; `apps/web/proxy.ts` refreshes the session cookie), `admin.ts` (service role, `server-only`); phone `apps/mobile/src/lib/supabase.ts` (session in expo-secure-store, chunked). All typed with `Database` from `@nfe/core`.
- Every admin-managed table has an audit trigger.

## 5. Environments and variables

One Supabase cloud project for the pilot (create a second "staging" project later if needed).

| Variable | Where | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Vercel, `apps/web/.env.local` | public |
| `SUPABASE_SERVICE_ROLE_KEY` | Vercel (server only) | secret |
| `CRON_SECRET` | Vercel | checked by `/api/cron/daily` |
| `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` | `apps/mobile/.env`, EAS env | public |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` | EAS env | Google sign-in |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Vercel | Web Google button; same value as `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`; empty = redirect sign-in |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Vercel (public key also as `NEXT_PUBLIC_VAPID_PUBLIC_KEY`), Edge Function secrets (private) | Web Push |
| `PUSH_DISPATCH_SECRET` | Edge Function secret + Vault | trigger → function auth |
| `EXPO_ACCESS_TOKEN` | Edge Function secret | optional, for Expo push security |
| `NEXT_PUBLIC_SENTRY_DSN` / `EXPO_PUBLIC_SENTRY_DSN` | Vercel / EAS env | error tracking (Sentry); empty = nothing sent. Options shared in `packages/core/src/monitoring/error-tracking.ts` (no personal data, no tracing) |
| `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` | Vercel / EAS secrets | optional: source map upload; without them `withSentryConfig` and the Expo plugin are not used |

See `.env.example`.

## 6. One-time setup (owner does the clicks; the code and SQL are in the repo)

1. Supabase: create project → `supabase link --project-ref <ref>` → `supabase db push`.
2. Supabase Auth: enable Google provider (client IDs from Google Cloud Console); keep "Allow new users to sign up" on (registration is controlled by the hook and `auth.signup`, not by this switch); enable the Email provider with OTP only if the admin will use email codes; add redirect URLs (Vercel domain, `nfeschedule://` app scheme); Hooks → Before User Created → `public.hook_before_user_created`.
3. Set `app_settings.auth.main_admin_email` to the owner's email (SQL editor or first-run screen), then sign in.
4. Edge Function: push the migration, then `supabase functions deploy push-dispatch --no-verify-jwt --use-api`; `supabase secrets set PUSH_DISPATCH_SECRET=<random> VAPID_PUBLIC_KEY=… VAPID_PRIVATE_KEY=… VAPID_SUBJECT=mailto:<department email>` (`EXPO_ACCESS_TOKEN` optional); in the SQL editor: `select vault.create_secret('https://<ref>.supabase.co/functions/v1/push-dispatch', 'push_dispatch_url'); select vault.create_secret('<same random>', 'push_dispatch_secret');`.
5. Vercel: import the repo, root `apps/web`, set env vars; the cron `0 0 * * *` → `/api/cron/daily` is already in `apps/web/vercel.json` (the route accepts only `Authorization: Bearer <CRON_SECRET>`). Full pilot steps: `docs/guides/pilot-launch.md`.
6. Expo: `eas init`, `eas build -p android --profile preview` for the pilot APK. Push on Android needs Firebase: add an Android app `com.diu.nfeschedule` in a Firebase project, download `google-services.json` and give it to EAS as the file variable `GOOGLE_SERVICES_JSON` (or put it in `apps/mobile/`, git-ignored); upload the FCM V1 service-account key with `eas credentials`.

## 7. Design decisions

| Decision | Reason |
|---|---|
| Supabase instead of a Node API server | One service for database, auth, storage and functions; free tier; RLS keeps rules in one place. |
| Parsing in Vercel route handlers | Node runtime, same TypeScript package as tests, service-role access, no extra server. |
| Dependency-free .docx reader | Exact control over cells, merged cells and soft line breaks; verified on the real file; runs anywhere Node runs. |
| Whole published routine synced to the phone (~600 rows) | Any section viewable offline; tiny size; simpler than per-user filtering. |
| Soft deletes + global `sync_seq` | One cursor per phone for all tables; tombstones let phones delete local rows. |
| Diff in TypeScript, publish in SQL | Same diff code for import and manual edits; publish stays one atomic transaction. |
| Settings as validated JSON | Admin can change structure without a release; zod schemas in `packages/core` keep values safe. |

## Faculty accounts (FAC-3)

A profile with `account_type = 'faculty'` and `faculty_id` (linked at sign-up by the teacher's email) gets `teaching` from `buildRoutineLocal`: a `Student` with `teacher` set, so `routineFor` returns the teacher's own classes and makeups in every section, `eventForStudent` / `noticesFor` cover the sections and courses they have, and `viewer = own ?? teaching` drives Home, Routine, reminders and calendar export on the phone and the web. Quick alert (`QuickAlertCard` on N-6, `packages/core/src/faculty/quick-alert.ts`) and contact editing (`FacultyContactForm` on Profile, `facultySelfForm`) are phone-only; RLS (`can_post_to_section`, "faculty self read / update" with `guard_faculty_self_update`) decides.
