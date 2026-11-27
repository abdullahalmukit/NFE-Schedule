-- issue-reports (ME-6, ADM-REP-1): "Report wrong information" from the class sheet
-- and the admin Reports page (A-14).
--
-- 1. A report remembers the date the student looked at and, for a makeup class
--    (no class slot), the exception it came from.
-- 2. Students may only file open reports while reporting is switched on
--    (feature flag `report_issue` and setting `support.report_issue_enabled`);
--    one open report per student, class, date and kind.
-- 3. Who resolved a report and when is set by the server when its status changes.

alter table public.issue_reports
  add column class_date   date,
  add column exception_id uuid references public.class_exceptions(id);

create index issue_reports_status_created on public.issue_reports (status, created_at desc);

create unique index issue_reports_one_open on public.issue_reports
  (user_id, coalesce(class_slot_id, exception_id), coalesce(class_date, '-infinity'::date), kind)
  where status = 'open';

-- Reporting switched on? A missing flag or setting keeps the default (on).
create or replace function public.reports_enabled() returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from feature_flags
                     where key = 'report_issue' and (not enabled or deleted_at is not null))
     and coalesce((select (value ->> 'report_issue_enabled')::boolean
                   from app_settings where key = 'support' and deleted_at is null), true);
$$;
revoke all on function public.reports_enabled() from public, anon;
grant execute on function public.reports_enabled() to authenticated;

alter policy "reports own" on public.issue_reports
  with check (
    user_id = auth.uid()
    and status = 'open'
    and resolved_by is null
    and resolved_at is null
    and (class_slot_id is not null or exception_id is not null)
    and length(coalesce(message, '')) <= 500
    and public.reports_enabled()
  );

create or replace function public.issue_reports_resolve() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'open' then
      new.resolved_by := null;
      new.resolved_at := null;
    else
      new.resolved_by := auth.uid();
      new.resolved_at := now();
    end if;
  else
    new.resolved_by := old.resolved_by;
    new.resolved_at := old.resolved_at;
  end if;
  return new;
end $$;

create trigger issue_reports_resolve before update on public.issue_reports
  for each row execute function public.issue_reports_resolve();
