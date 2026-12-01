# Roadmap

Five phases and three gates from the proposal (Section 12). Work is split into feature branches; **the branch name is the feature name** (kebab-case, no prefix). Do them in this order; each one starts from an up-to-date `main`.

Status legend: ☐ to do · ◐ in progress · ☑ done (update this file in the branch that finishes the feature).

## Phase 1 — Plan and design

| Branch | Delivers | Done when |
|---|---|---|
| ☑ `project-setup` | pnpm workspace, `apps/web`, `apps/mobile`, `packages/{core,parser,ui}`, TypeScript strict, ESLint, Prettier, Vitest, move parser test into Vitest, root scripts (`dev`, `build`, `test`, `lint`, `typecheck`) | `pnpm test` runs the Fall 2026 parser test green; `pnpm typecheck` clean |
| ☑ `design-system` | `packages/ui`: tokens → Tailwind preset + RN theme, fonts (Space Grotesk, Inter, Hind Siliguri), icons, core components from `DESIGN_SYSTEM.md` §5, logo SVG + app icons + splash + favicons | A storybook-like `/dev/ui` page on web and a dev screen on mobile show every component in dark and light |
| ☑ `supabase-schema` | Push migrations to the cloud project, fix errors, run `DATABASE.md` §4 checks, generate types, Supabase client helpers for web (SSR) and mobile | Checks pass; types committed |

**Gate 1:** department approves the design (screens 1–8 + N-/A- list).

## Phase 2 — Core backend and admin

| Branch | Delivers (requirement IDs) |
|---|---|
| ☑ `auth-diu-signin` | AUTH-1…3, AUTH-6, AUTH-8, AUTH-9; Google sign-in on web and mobile; email code; guest mode; N-1, N-17; profile bootstrap |
| ☑ `admin-shell` | Admin layout, area-based navigation, dashboard A-0, admins page A-17 (AUTH-4, AUTH-5), audit log A-18 |
| ☑ `app-settings` | `packages/core/settings` schemas + defaults, Settings pages A-16, feature flags, i18n overrides, semesters & time slots, week (ADM-SET-1, ADM-SET-2) |
| ☑ `master-data-manual` | Courses, faculty, departments, batches, rooms pages (ADM-MD-4, ADM-MD-5) |
| ☑ `master-data-import` | Readers for csv / xlsx / json / docx / doc / pdf, import wizard, presets, templates download (ADM-MD-1…3) |
| ☑ `routine-import` | Upload, parse route, review screen (mockup 8), warnings & overrides, apply to draft (ADM-RT-1, ADM-RT-2, ADM-RT-10, ADM-RT-11) |
| ☑ `routine-publish` | Diff preview, publish dialog, version history, rollback (ADM-RT-3, ADM-RT-4, ADM-RT-7) |
| ☑ `routine-editor` | Manual grid editor with drafts, live clash check, silent fix, build from scratch (ADM-RT-5, ADM-RT-6) |
| ☑ `admin-views` | Teacher / room views, load, free rooms (ADM-RT-8), admin exceptions (ADM-RT-9) |

**Gate 2:** importing `fixtures/routine-fall-2026-v5.docx` through the admin panel reproduces the file exactly (578 classes; spot-check 10 cells against the Word file) and publishing works end to end.

## Phase 3 — Student apps

| Branch | Delivers |
|---|---|
| ☑ `routine-core` | `packages/core` routine computation, version in effect, course colours, time formatting, Bangla digits — with tests from the fixture |
| ☑ `offline-sync` | Mobile SQLite schema, sync engine, outbox, triggers, freshness label (SYNC-1…4) — phone test with a new dev client still to do |
| ☑ `student-onboarding` | N-1, screen 1, section change (ONB-1…3) — "Change class" is on the Menu tab until the Menu screen exists; phone test still to do |
| ☑ `student-home` | Screen 2 (HOME-1), bottom tabs from `nav.tabs` — bell dot added in push-notifications; phone test still to do |
| ☑ `student-routine` | Screens 3, N-2, N-3, N-4, N-16 (RT-2…8, RT-10, RT-11) — room taps open a week list until empty-rooms; download button comes with share-export; N-16 needs the previous version already on the phone; phone test still to do |
| ☑ `faculty-directory` | Screen 4, N-5, directory (FAC-1, FAC-2) — directory opens from the temporary Menu tab until student-menu; photos load online only (initials offline); phone test still to do |
| ☑ `academics` | Screen 5, N-6 post form, notices (AC-1…3, NT-1, CR-5) — admin Notices page A-11 (ADM-NT-1) added here; push arrives with push-notifications; phone test still to do |
| ☑ `cr-management` | N-7 apply, A-10 requests / assign / revoke, CR policy (CR-1…6) — CR phone from the application shown to that section (Contact: call, SMS, WhatsApp); manually assigned CRs have no phone; migration `20261122000001_cr_rules` must be pushed; phone test still to do |
| ☑ `push-notifications` | push tokens, `push-dispatch` Edge Function, trigger + cron retry, in-app list N-13, Web Push (NT-2, NT-3) — texts in the reader's language from `notifications.templates`; Web Push sending is ready, the browser subscribe button comes with `pwa`; migration `20261123000001_push_dispatch` must be pushed, function deployed, Vault and FCM set up; phone test still to do |
| ☑ `empty-rooms` | Screen 6, N-9 (RM-1, RM-2) — free rooms follow posted class changes and holidays; table view toggle in the title row; no schema change; phone test still to do |
| ☑ `student-menu` | Screen 7, N-10 extra courses, N-14 settings, theme, language (ME-1, ME-7, ME-8) — profile Edit changes the name; notes, attendance, calendar, reminders and "Check for updates" rows say "Coming soon" until their branches; no schema change; phone test still to do |
| ☑ `attendance-notes` | N-11, N-12 (ME-2, ME-3) — marks also from the class sheet; one fixed id per class and date (re-marking after removal); DB check `22-personal.sql` passes live; no schema change; phone test still to do |
| ☑ `pwa-shell` | Web offline data (the phone sync engine on IndexedDB), service worker, manifest, install prompt, Web Push subscribe (iOS 16.4+ from the home screen), "New version — Reload" banner, web Home and Routine (SYNC-5, UPD-4, HOME-1, RT-2, RT-3) — checked in a production build: service worker active, pages open with the server down; VAPID keys still to be set (Vercel + Edge Function) |
| ☑ `web-student-pages` | The other student screens on the web: academics, rooms, menu, settings, extra courses, attendance, notes, teacher / course / room, search, notifications, choose class — plus class sheet and What changed; posting (N-6, with edit / delete and the teacher quick alert) and Apply as CR (N-7) added in `pilot-readiness`; checked as a guest in the browser, signed-in use still to check |
| ☑ `app-updates` | EAS profiles and channels, OTA banner, App releases page A-15, update sheet / blocking screen N-15 (UPD-1…3, ADM-REL-1) — "Mandatory" sets the minimum to the release's own code (no schema change); APK upload limited by the project's upload size limit, a link works instead; DB check `23-app-releases.sql` passes live; needs a new native build (expo-updates, expo-application); phone test still to do |
| ☑ `reminders-calendar` | Local reminders, .ics / Google Calendar export (NT-4, ME-4) — reminder choice (Off / admin's minutes, default from `reminders`) in Settings, kept on the phone; rescheduled after every successful pull (also background) for the next 7 days, following class changes and holidays; tap opens that day's routine; .ics from today to the semester's end via the share sheet (phone) or a download (web), Google Calendar through its import page; behind feature flag `calendar_export`; reminders are phone-only; no schema change; needs a new native build (expo-sharing, expo-file-system); phone test still to do |
| ☑ `ui-refresh` | Mukit's UI/UX update (2026-11-27): vibrant palette and gradients, type one step smaller, compact class cards (start · dotted line · end), full-width free time, off-day message; Home header (photo, department, batch / section) + Upcoming class / exams / deadlines / Quick access (`home.cards` gains `quick_access`); Routine header (Class routine, semester, department, Sync, search; no version line, only "Showing"); Empty rooms for every day on one page (list per day, table rooms × days); Notifications in two tabs (own / Department) with Mark all as read and Clear all (device only); Menu profile card + View profile (N-18), Quick access, grouped rows, All CRs for everyone (N-19), About us developer card. No schema change; checked in the browser as a guest (web); phone screens typecheck but are not run on a device |
| ☑ `faculty-tools` | Faculty routine, quick alerts, self profile edit (FAC-3) — a faculty account's Home, Routine, Academics, reminders and calendar export show the teacher's own classes in every section (batch holidays drop only that batch's classes); quick alert on N-6 (flag `faculty_quick_alert`): "Cancelled" = class exception for an unchanged class, "15 min late" = notice to the class's section or lab group in English and Bangla until midnight; Profile → contact details (phone, office room, hours, visibility; email, name and photo stay with the office); migration `20261127000001_faculty_self` (teacher reads own record, email and photo guarded) must be pushed, then `pnpm db:test 24`; phone test still to do |
| ☑ `issue-reports` | Report flow + admin reports A-14 (ME-6, ADM-REP-1) — "Report wrong information" on the class sheet (phone and web; signed in, online only; wrong room / time / teacher, class missing, something else with a few words); the report keeps the date and, for a makeup class, the exception; hidden when flag `report_issue` or `support.report_issue_enabled` is off (the insert policy checks the same); admin Reports page with Open / Fixed / Dismissed, the class as reported, links to the routine (editor for a draft) and a class change for a coming date, Mark fixed / Dismiss / Reopen; migration `20261128000001_issue_reports` must be pushed (after `faculty-tools`' `20261127000001`), then `pnpm db:types` and `pnpm db:test 25`; phone test still to do |

## Phase 4 — Pilot

| Branch | Delivers |
|---|---|
| ◐ `pilot-readiness` | Error tracking (Sentry free tier), admin guide and CR guide in `docs/guides/` (Bangla + English), seed of real faculty / course data from the department, preview APK build, Vercel production deploy, daily cron. **Requires `app-updates` done first: the first APK given to students must include OTA updates** (`APP_UPDATES.md` §1) — code done: Sentry on web (browser, server, global error page) and phone, off without a DSN, no personal data; `/api/cron/daily` + `apps/web/vercel.json`; guides and the checklist `docs/guides/pilot-launch.md`. Owner still to do: Sentry projects and DSNs, Vercel production deploy, preview APK, real data through the admin panel. Users page A-13 (ADM-USR-1, AUTH-8) added here: tabs by status, search, approve / reject pending accounts, set active / alumni / disabled; Edit account: type, section / lab group (batch follows), faculty link (one account per record). Pilot feedback: CR edit / delete of notices and exams (phone), deleted notices now leave every phone (migration `20261129000001_notice_tombstones` must be pushed), web Routine date strip like the phone (no week arrows, swipe), web posting + Apply as CR, teacher phone shown by default for new faculty (migration `20261129000002_faculty_phone_visible`), Android live class card + upcoming card (native module `class-alerts`, needs a new APK) |
| ☑ `ui-polish` | Pilot feedback: NFE mark on class alerts and push notifications, class card kept on "Clear all", update prompt gone once the release is installed (install time vs `published_at`), refreshed logo and full-bleed PWA icons, opening screen with the app name, skeleton cards while loading, round web avatars, web push offered on Home, each Menu setting on its own screen, teacher photos re-sent when an account links (migration `20261129000004`), teachers notified and shown only posts about their own courses or lab groups (migration `20261129000005`, check `27-teacher-notifications.sql`). Owner still to do: push both migrations, new APK, `NEXT_PUBLIC_VAPID_PUBLIC_KEY` on Vercel |
| ☑ `web-refresh` | Web like the phone (2026-11-30): today's Routine cards say "Ongoing" with a live progress bar (time passed / left) or "Ended"; Home hero card turns into "Ongoing class" with progress; Home's day list marks running / finished classes and opens the Routine; new web logo (Mukit's `NFE_Schedule_Logo.svg`) for the in-page logo, favicon, Apple icon, PWA icons (`?v=3`) and push badge — the phone keeps its logo; an open page syncs every 5 minutes and at once when a Web Push arrives (bell and lists refresh without a reload); a re-sent post replaces its notification. No schema change; checked in the browser as a guest (Routine) and in `/dev/ui` (Home cards) |
| ☑ `pilot-fixes-department-date` | "Today" on the department's clock (2026-11-30): the admin panel runs on a UTC server, so from 00:00 to 06:00 in Dhaka it used yesterday (class change past-date check, publish date, exceptions, reports, version in effect). Shared `departmentToday()` in `@nfe/core` (UTC+6, `DEPARTMENT_UTC_OFFSET`); the database functions that use `current_date` run in `Asia/Dhaka` (migration `20261130000002`, check `29-department-time-zone.sql`). Owner still to do: push the migration |
| ☑ `pilot-fixes-teacher-posts` | Teacher fixes (2026-11-30): a teacher always sees the notices and exams they posted (a section notice naming no course, or a post about another course, was hidden from its own author, so it could not be edited or deleted) — phone and web, `TeacherView.userId`; Quick access shows Post in place of Attendance for a teacher. No schema change |
| ☑ `pilot-fixes-teacher-cr-apply` | Only students apply for CR access (2026-12-01): teachers no longer see "Apply for CR access" on Academics, and the apply page tells them it is for students (phone and web); `apply_for_cr` and the `cr_requests` insert policy refuse any other account (hint `student`, migration `20261201000001`, check `30-cr-apply-students-only.sql`). Requests already sent stay for the admin to reject. Owner still to do: push the migration |
| ☑ `menu-sign-out` | Sign out at the bottom of Menu (2026-12-01, Mukit's request: it was only at the end of Settings): an Account group with "Sign out" and the signed-in email, above About us, on phone and web; hidden for guests; new `logOut` icon. No schema change |
| ☑ `web-google-button` | Web sign-in with Google's own button (2026-12-01, Mukit's request: the account chooser showed the Supabase address): Google Identity Services → ID token → `signInWithIdToken`, like the phone; on only when `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is set; the redirect sign-in stays as a link and as the fallback; `/auth/next` ends guest mode after any sign-in. No schema change. Owner still to do: Google Cloud origins, Vercel variable, check the chooser text |
| ☑ `web-teacher-contact` | Teacher contact details on the web (2026-12-02, Mukit's request: the phone had it, the web did not): web Profile shows the same form for a faculty account linked to a teacher record — phone, office room, consultation hours and which of email / phone / office students see (FAC-3, online only; email, name and photo stay with the office). Same core schema and texts as the phone, no schema change. Checked by typecheck and as a guest in the browser; signed-in teacher view still to check |
| ☑ `admin-sidebar` | Admin panel layout (2026-12-02, Mukit's request: a nicer, easier admin panel). No feature, route or schema change. Side menu on the left in groups with icons — Dashboard · Routine (versions, teacher and room views, class exceptions) · Master data (courses, faculty, batches, rooms) · People (users, CR requests, admins) · Communication (notices, calendar, reports) · System (app releases, settings, audit log); only the areas the admin holds; current page marked; collapses to an icon rail (kept in a cookie); a slide-in drawer on phones and tablets. Compact top bar: where you are (group › page), signed-in name, Sign out. Dashboard A-0: gradient card with the active semester and the routine in effect, stat cards with icons that open their page, "Needs attention" (accounts waiting, CR requests, open reports, routine drafts / uploads to review), quick actions with icons, students per batch as bars. `adminNavGroups()` in `@nfe/core` replaces `adminNav()`; `AdminSidebar` in `@nfe/ui/web`. Checked in the browser (dark, light, rail, phone drawer); Mukit checked the admin pages signed in |
| ☐ `pilot-fixes-*` | One branch per fix found during the pilot (e.g. `pilot-fixes-room-chip`) |

**Gate 3:** pilot batch confirms reliability (adoption, accuracy, fewer queries, survey — proposal 12.4).

## Phase 5 — Launch

| Branch | Delivers |
|---|---|
| ☐ `home-widget` | Android widget (ME-5) |
| ☐ `share-export` | Routine as image / PDF, WhatsApp share (RT-9) |
| ☐ `store-release` | Play Store listing assets, production build, signing per `APP_UPDATES.md` §3 |
| ☐ `handover` | Final docs, admin transfer tested |

## Definition of done (every branch)

1. Requirement IDs listed in the branch are met; screens match `SCREENS.md` and the mockups.
2. `pnpm lint && pnpm typecheck && pnpm test` pass; new logic has tests.
3. New tables or columns: migration added, RLS policies added, types regenerated, `sync_pull` list updated if the phone needs the table.
4. New configurable value: added to `app_settings` defaults + zod schema, not hard-coded.
5. Texts in both `en` and `bn`.
6. Works offline where the requirement says so.
7. `ROADMAP.md` status updated.
8. Commits follow `GIT_WORKFLOW.md`.
