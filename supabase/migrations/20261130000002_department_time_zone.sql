-- Department dates (2026-11-30).
--
-- The database runs in UTC, so `current_date` was the day before from 00:00 to
-- 06:00 in Dhaka: publishing then without a date set yesterday as the first
-- day, and the past-date check let yesterday through. These functions now run
-- on the department's clock (UTC+6, the same as `DEPARTMENT_UTC_OFFSET` in
-- packages/core). Only the time zone setting is added; bodies are unchanged.
-- None of them turns a timestamp into text, so nothing else changes.

alter function public.publish_routine_version(
  uuid, date, boolean, uuid[], uuid[], text, text[]) set timezone = 'Asia/Dhaka';
alter function public.archive_superseded_versions(uuid) set timezone = 'Asia/Dhaka';
alter function public.copy_version_to_draft(uuid, text, public.version_source) set timezone = 'Asia/Dhaka';
alter function public.create_empty_draft(uuid, text) set timezone = 'Asia/Dhaka';
alter function public.admin_dashboard() set timezone = 'Asia/Dhaka';
alter function public.daily_maintenance() set timezone = 'Asia/Dhaka';
