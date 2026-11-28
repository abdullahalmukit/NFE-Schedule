# Database

Source of truth: `supabase/migrations/` (cloud project only). Commands (root `package.json`; Supabase CLI 3 targets a local stack unless `--remote` is given, so the scripts always pass it):

| Script | Does |
|---|---|
| `pnpm db:push:dry` | `supabase db push --remote --dry-run`: list migrations that would be applied |
| `pnpm db:push` | `supabase db push --remote` |
| `pnpm db:types` | regenerate `packages/core/src/types/database.ts` (run after every schema change) |
| `pnpm db:test` | run the checks in `supabase/tests/` (§4) |
| `pnpm db:advisors` | Supabase security and performance advisors (§5) |

| Migration | Contents |
|---|---|
| `20261113000001_schema.sql` | Enums, `sync_seq`, all tables, touch triggers |
| `20261113000002_security.sql` | Helper functions, public views, row-level security, guard and audit triggers |
| `20261113000003_functions.sql` | Auth hook, new-user trigger, `choose_section`, CR functions, publish / archive, notification recipients, `notify_on_post`, `sync_pull`, `daily_maintenance` |
| `20261113000004_storage_and_defaults.sql` | Storage buckets and policies, default settings and feature flags, NFE department |
| `20261115000001_admin_management.sql` | Main-admin-only `invite_admin`, `set_admin_areas`, `revoke_admin`, `cancel_admin_invite`, `transfer_main_admin` (AUTH-4, AUTH-5); `admin_dashboard()` counts for A-0 |
| `20261115000002_claim_main_admin.sql` | `claim_main_admin()`: the account matching `auth.main_admin_email` takes the main role when none exists (email set after sign-up) |
| `20261116000001_settings_helpers.sql` | `set_active_semester()` (one active semester, routine area); `app_settings.updated_by` filled by a trigger |
| `20261123000001_push_dispatch.sql` | pg_net + pg_cron; `notification_events.dispatch_attempts` / `dispatch_started_at`; `notify_on_post` adds template data (course, date, time, room, note, event kind); `notifications.templates` reshaped to title + body per kind; `register_push_token` / `unregister_push_token`, `my_notifications` (60 days), `mark_notifications_read`; service-role `claim_notification_events`, `event_push_targets`; trigger `dispatch_push` and cron job `push-dispatch-retry` call the Edge Function through `call_push_dispatch` (URL and secret from Vault) |
| `20261123000002_lock_dispatch_trigger.sql` | `dispatch_notification_event()` (trigger function) not callable by anon / signed-in users |
| `20261114000001_lock_down_functions.sql` | `signup_settings()` (holds the private blocked-email list) no longer callable by anon / signed-in users; trigger functions not callable directly; fixed `search_path` on four functions |
| `20261128000001_issue_reports.sql` | `issue_reports.class_date` and `exception_id` (makeup classes); insert only as `open`, unresolved, with a class, message ≤ 500, while `reports_enabled()` (flag `report_issue` and `support.report_issue_enabled`); one open report per student, class, date and kind; `resolved_by` / `resolved_at` set by a trigger on status change (ME-6, ADM-REP-1) — **not pushed yet** |

All migrations above are applied to the cloud project. Never edit an applied migration; add a new one.

## 1. Entities

Reference: `departments`, `semesters`, `time_slots`, `batches`, `sections`, `lab_groups`, `courses`, `faculty`, `buildings`, `rooms`, `calendar_days`.
Routine: `routine_versions` (draft / published / archived, effective date, parent), `class_slots`, `class_exceptions`.
People: `profiles` (1:1 with `auth.users`), `section_changes`, `admin_permissions`, `admin_invites`, `cr_requests`, `cr_assignments`.
Communication: `notices`, `academic_events`, `notification_events`, `notification_reads`, `push_tokens`.
Personal: `extra_enrolments`, `attendance_records`, `notes`, `issue_reports`.
System: `app_settings`, `feature_flags`, `i18n_overrides`, `import_runs`, `import_mapping_presets`, `app_releases`, `audit_log`.
Views: `faculty_public` (guests), `faculty_directory` (signed in; contacts filtered), `section_crs`.

Day index everywhere: 0 = Saturday … 6 = Friday.

## 2. Personal routine for a date (RT-1) — `packages/core/src/routine/compute.ts`

Inputs (all from local data): profile (section, lab group), extra enrolments, published versions, class slots, exceptions, calendar days, time slots, week settings.

```
routineFor(date):
  if date's weekday not in week.working_days → []
  cal = calendar day covering date (respecting applies_to batch filter)
  if cal.type in (holiday, no_class, exam_week*) → { off: cal }   (*exam_week shows exams instead)
  v = version in effect on date (latest published with effective_from ≤ date)
  base = slots of v where day = weekday(date) and (
           (section = mySection and (labGroup is null or labGroup = myLabGroup))
        or matches an extra enrolment (same course + section, and lab group if set))
  for each exception on date for those sections:
     cancelled   → mark slot cancelled (still shown, struck through)
     room_change → override room
     rescheduled → move to new_date / new_time_slot (remove here, add on new date)
     makeup      → add a virtual class
  sort by start time; insert free-time gaps between classes
```

As built (`routine-core`): `routineFor(data, student, date)` returns `{versionId, off, entries, movedAway, hiddenLabSessions}`. Entries carry a status: `normal`, `cancelled` (still listed), `room_changed` (room replaced), `moved_here` (rescheduled to this date or time), `makeup`; classes rescheduled to another date are left out of the list and reported in `movedAway` with their new date and time. `special` calendar days keep classes; `holiday`, `no_class` and `exam_week` show none. `weekRoutine` gives seven days, `freeGaps` the free time between classes that take place, `versionInEffectFor` and `calendarDayFor` the rules above. Formatting lives in `packages/core/src/format/`: `formatTime` / `formatRange` ("13:10" → "01:10" as in the file, or 24 h), `formatDuration`, `toBanglaDigits` / `localDigits`, and `courseColorIndex` (FNV-1a of the code → 0–7 for `courseTone`).

The same function runs on the web, the phone, the Home widget and the reminder scheduler. It has unit tests built from the Fall 2026 fixture (e.g. 263-A Lab A1 on a Wednesday = 0531-1104 A1 at 08:20 and 0511-1105 at 14:40, with A2's 09:50 session hidden — mockup 3).

## 3. Version in effect

`version_in_effect(semester, date)` in SQL and `versionInEffect()` in `packages/core` must agree: the published version of the semester with the latest `effective_from ≤ date`. Publishing a version dated in the future leaves the current one live until that date; the daily job archives superseded versions.

Archived versions of the active semester and their classes stay readable by active members, so the phone can show what changed against the previous version (N-16) and the "Changed" badge (RT-7). Guests and older semesters see only published versions.

## 4. Database checks (`supabase/tests/`)

`pnpm db:test` runs every `NN-*.sql` file against the cloud project. Each file runs in its own transaction: `_setup.sql` creates test users (directly in `auth.users`, so the new-user trigger runs), a test semester, batch T263 with sections A and B, and `pg_temp` helpers to act as a guest or as a signed-in user; the check records results; the transaction always ends in `ROLLBACK`, so no test user or row is kept.

| File | Checks |
|---|---|
| `01-sync-pull.sql` | `sync_pull(0)` as anon: runs, no `me`, no profiles, no attendance / notes / extra courses, private settings hidden, public data visible; as a student: own profile and only own private rows |
| `02-profile-guard.sql` | A student cannot change own account type, status or email, nor another profile; can change own language |
| `03-signup-rule.sql` | `hook_before_user_created`: restricted refuses gmail.com and look-alike domains, accepts diu.edu.bd and subdomains; any accepts both; invited faculty email accepted and blocked email refused in both modes; admin message returned; only the auth service may call the hook |
| `04-pending-approval.sql` | With `auto_register = false`: new account pending, cannot read notices, post, apply for CR or approve itself; `review_signup` by a users-area admin activates it; invited faculty active at once |
| `05-cr-exceptions.sql` | CR of A can post a class exception for A (and a notification event is created), not for B; a plain student cannot |
| `06-cr-apply-limit.sql` | A student of A can apply for B; approval refused at `max_per_section`; works again below the limit |
| `07-function-privileges.sql` | `signup_settings()` not callable by anon / signed-in users; helper functions have a fixed `search_path` |
| `09-admin-management.sql` | Invite existing account (granted at once) or new email (applied at first sign-in); area / email validation; area changes and revoke take effect at once; only the main admin manages admins; dashboard counts for admins only; admin changes audited with the actor; handover; `claim_main_admin` |
| `10-settings.sql` | Settings area changes settings, features and texts (others and students cannot); phones receive changes via `sync_pull`; routine area adds semesters and time slots and switches the active semester (exactly one active); calendar area adds days and ranges per batch |
| `11-master-data.sql` | Courses, faculty / departments, batches / sections / lab groups and buildings / rooms each writable only by their area; students cannot; one active initial per department; guests never see teacher contacts; contact visibility honoured in `faculty_directory`; only the faculty area uploads to `faculty-photos` |
| `12-master-import.sql` | `apply_master_import` adds and updates teachers (with new departments) and courses in one step; writes only the values given (null clears); only the admin of that area; a run is applied once; one bad row rolls back the whole import; students cannot; changes appear in the audit log |
| `13-routine-import.sql` | `apply_routine_import` creates batches, sections, lab groups, rooms, courses, teachers (guest with department) and time slots and a draft version with every class placed; only the routine area (no other area needed); students cannot see the draft; one draft per semester; labels unique per semester; a run is applied once; a class that cannot be placed rolls everything back; `set_routine_rules` only for routine / settings admins |
| `14-routine-publish.sql` | Publishing needs the routine area; affected-student count only for routine admins; publish today by the admin; chosen batches graduate and their students become alumni (others untouched); only the affected sections are notified; the profile guard still stops students changing their status; restore copies every class into a new draft; one draft per semester; a later effective date keeps the current version in effect; no date in the past |
| `15-routine-editor.sql` | Routine admins add a batch, section and lab group and rename them without the batches area (others cannot); a draft's classes are moved, added and removed; a published version's classes cannot be changed or added to; an empty draft starts as a manual version; still one draft per semester |
| `16-admin-exceptions.sql` | A routine admin posts class exceptions for any section (no CR role) and withdraws them; the section, or only the lab group for a lab-group makeup, is notified; admins of other areas cannot post |
| `17-archived-versions.sql` | Active members read archived versions of the active semester and their classes, also through `sync_pull` (for "What changed", RT-8); drafts, older semesters, pending accounts and guests do not; guests still read the published version |
| `18-cr-posts.sql` | A CR posts a course notice and an exam date to their own section (the section is notified); not to another section, not department-wide, not in another user's name; a plain student cannot post; students read the posts |
| `19-admin-notices.sql` | A notices-area admin posts department and batch notices (department reaches everyone), pins and deletes a CR's notice; an admin of another area cannot post or unpin; students no longer see the deleted notice and read the batch notice |
| `20-cr-rules.sql` | `apply_for_cr` refuses when the `cr_apply` flag is off or applications are closed, another section when `allow_any_section` is off, an empty message when required, a second pending request and an existing CR, and needs a phone and a valid email; a student withdraws (not approves) their own request; the CR's application phone, email and account photo show to every signed-in member and CR admins (CR list profile); a revoked CR stays in `section_crs` as a deleted row; `expire_with_semester` off keeps last semester's CR |
| `21-push.sql` | A push token moves to the account signed in on the phone; unknown kinds refused; guest devices saved without a user; a section notice targets section A devices only, not the author, with each reader's language; guests get only department-wide events; an event is claimed once; class-change events carry type, course, time and note; the in-app list shows unread then read; a non-recipient cannot mark an event; sign-out removes only the caller's token; students cannot list devices; the push trigger function is not callable through the API |
| `22-personal.sql` | A removed attendance mark can be marked again by upserting the same id; a second row for the same class and date is refused (`attendance_unique`, so the app uses one fixed id per class and date); a note cannot be written for someone else; another student cannot read marks or notes; `sync_pull` gives the student their own marks |
| `23-app-releases.sql` | Releases area adds a release, changes its minimum and removes it; other admins and students cannot; guests read releases and get them (and tombstones) from `sync_pull`; only the releases area uploads to `app-releases` |
| `24-faculty-self.sql` | A teacher's account (linked by email at sign-up) reads and edits their own phone, office room, consultation hours and contact visibility, not name, initial, email or photo, and not another teacher's record; a teacher cancels a class and posts a late notice to a section they teach; another teacher cannot (needs migration `20261127000001_faculty_self`) |
| `25-issue-reports.sql` | A student reports a class with its date; the same open report twice, a report filed as fixed, one without a class, one in another user's name and one while reporting is off are refused; the student cannot change the status; other students and admins of other areas neither see nor resolve it; a reports admin marks it fixed (who and when recorded by the server, not the client) and reopens it (cleared); the same class can be reported for another date |
| `08-account-roles.sql` | Main admin by email only while none exists (AUTH-3); faculty email → linked faculty account, students cannot link themselves, users-area admin links / unlinks (AUTH-6); admin-invite and CR-email accounts active at once with auto registration off, others pending (AUTH-8) |

Still to check: importing the Fall 2026 fixture creates 55 sections, 578 `class_slots`, 138 with a lab group — runs once the import exists (`routine-import`, Gate 2).

Not checkable from SQL: the "Before User Created" hook must be switched on in Supabase Dashboard → Authentication → Hooks (`public.hook_before_user_created`).

## 5. Advisors (Supabase Dashboard → Advisors, or `pnpm db:advisors`)

No "RLS disabled" findings. Known, intentional findings:

- **Security definer view** (`faculty_public`, `faculty_directory`, `section_crs`): intentional. They run with the owner's rights to expose a column subset of a protected table: `faculty_public` (guests: initials, names, designations), `faculty_directory` (signed-in members: plus the contacts each teacher chose to show), `section_crs` (signed-in members: CR names per section, no emails; needed for "Your CRs for 263-A").
- **Security definer function executable by anon / authenticated**: intentional. They are either RLS helpers that policies call as the current user (`has_admin_area`, `is_active_member`, `is_cr_of`, ...) or RPCs the apps call (`apply_for_cr`, `choose_section`, `review_*`, `publish_routine_version`, ...), each checking the caller itself. `rls_auto_enable()` is Supabase's own function, not ours.
- **Extension in public** (`citext`): left as is; moving it would touch every citext column.
- Performance (`auth_rls_initplan`, `multiple_permissive_policies`, `unindexed_foreign_keys`, `unused_index`): not an issue at this data size (a few thousand rows); revisit after the pilot.
