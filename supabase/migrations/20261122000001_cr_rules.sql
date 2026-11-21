-- CR management (CR-1…CR-6, AC-3). All "create or replace"; nothing is dropped.
--
-- 1. apply_for_cr honours every switch the admin has: feature flag `cr_apply`,
--    `cr.policy.applications_open`, `allow_any_section` (own section only when
--    off) and `require_message`; refuses a section the user is already CR of.
--    Errors carry a short HINT the apps translate.
-- 2. `cr.policy.expire_with_semester` = false keeps CRs across semesters
--    (is_cr_of and the CR limit count every unrevoked assignment).
-- 3. section_crs: the phone a CR gave in their application, shown only to active
--    members of that section and to CR admins (the apply form says so). Revoked
--    CRs now stay in the view as deleted rows, so phones drop them on sync
--    (before, they vanished from the view and phones kept them).

create or replace function public.cr_terms_expire() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select (value->>'expire_with_semester')::boolean
                     from app_settings where key = 'cr.policy'), true)
$$;
revoke execute on function public.cr_terms_expire() from public, anon;

create or replace function public.is_cr_of(p_section uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from cr_assignments
                 where user_id = auth.uid() and section_id = p_section
                   and (semester_id = active_semester_id() or not cr_terms_expire())
                   and revoked_at is null and deleted_at is null)
$$;

-- Current CRs of a section, for the limit.
create or replace function public.cr_count(p_section uuid, p_semester uuid) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from cr_assignments
   where section_id = p_section and revoked_at is null and deleted_at is null
     and (semester_id = p_semester or not cr_terms_expire())
$$;
revoke execute on function public.cr_count(uuid, uuid) from public, anon;

create or replace function public.apply_for_cr(p_section uuid, p_message text default null, p_phone text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_policy jsonb := coalesce((select value from app_settings where key = 'cr.policy'), '{}');
  v_msg text := nullif(trim(coalesce(p_message, '')), '');
  v_phone text := nullif(trim(coalesce(p_phone, '')), '');
begin
  if not is_active_member() then
    raise exception 'Sign in with an approved account first' using hint = 'notMember';
  end if;
  if exists (select 1 from feature_flags where key = 'cr_apply' and (not enabled or deleted_at is not null))
     or coalesce((v_policy->>'applications_open')::boolean, true) = false then
    raise exception 'CR applications are closed' using hint = 'closed';
  end if;
  if coalesce((v_policy->>'allow_any_section')::boolean, true) = false
     and p_section is distinct from (select section_id from profiles where id = auth.uid()) then
    raise exception 'You can apply only for your own section' using hint = 'ownSection';
  end if;
  if coalesce((v_policy->>'require_message')::boolean, false) and v_msg is null then
    raise exception 'Write a short message' using hint = 'message';
  end if;
  if length(v_msg) > 500 or length(v_phone) > 20 then
    raise exception 'Message or phone is too long' using hint = 'long';
  end if;
  if is_cr_of(p_section) then
    raise exception 'You are already CR of this section' using hint = 'already';
  end if;
  insert into cr_requests (user_id, section_id, semester_id, message, phone)
  values (auth.uid(), p_section, active_semester_id(), v_msg, v_phone)
  returning id into v_id;
  return v_id;
exception when unique_violation then
  raise exception 'You already have a pending request for this section' using hint = 'pending';
end $$;

create or replace function public.review_cr_request(p_request uuid, p_approve boolean, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  r cr_requests%rowtype;
  v_max int := coalesce((select (value->>'max_per_section')::int from app_settings where key = 'cr.policy'), 2);
begin
  if not has_admin_area('cr') then raise exception 'Not allowed'; end if;
  select * into r from cr_requests where id = p_request and status = 'pending' for update;
  if not found then raise exception 'Request not pending'; end if;

  if p_approve then
    if cr_count(r.section_id, r.semester_id) >= v_max then
      raise exception 'Section already has % CRs. Revoke one or raise the limit in Settings.', v_max;
    end if;
    insert into cr_assignments (section_id, semester_id, user_id, source, request_id, assigned_by)
    values (r.section_id, r.semester_id, r.user_id, 'request', r.id, auth.uid());
  end if;

  update cr_requests set status = case when p_approve then 'approved' else 'rejected' end::request_status,
         reviewed_by = auth.uid(), reviewed_at = now(), review_note = nullif(trim(coalesce(p_note, '')), '')
   where id = p_request;

  insert into notification_events (kind, title, body, data, target, created_by)
  values ('cr_status',
          case when p_approve then 'CR access approved' else 'CR request not approved' end,
          coalesce(p_note, ''), jsonb_build_object('section_id', r.section_id),
          jsonb_build_object('user_ids', jsonb_build_array(r.user_id)), auth.uid());
end $$;

create or replace function public.assign_cr(p_section uuid, p_user uuid default null, p_email text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_max int := coalesce((select (value->>'max_per_section')::int from app_settings where key = 'cr.policy'), 2);
  v_email text := nullif(lower(trim(coalesce(p_email, ''))), '');
begin
  if not has_admin_area('cr') then raise exception 'Not allowed'; end if;
  if p_user is null and v_email is null then raise exception 'Choose a user or enter an email'; end if;
  if p_user is null then select id into p_user from profiles where email = v_email::citext; end if;
  if cr_count(p_section, active_semester_id()) >= v_max then
    raise exception 'Section already has % CRs', v_max;
  end if;
  insert into cr_assignments (section_id, semester_id, user_id, invited_email, source, assigned_by)
  values (p_section, active_semester_id(), p_user, case when p_user is null then v_email end, 'manual', auth.uid())
  returning id into v_id;
  return v_id;
exception when unique_violation then
  raise exception 'Already CR of this section';
end $$;

create or replace view public.section_crs as
  select a.section_id, a.semester_id, p.id as user_id, p.full_name, a.updated_at,
         coalesce(a.deleted_at, a.revoked_at) as deleted_at, a.sync_version,
         case when public.has_admin_area('cr')
                or (public.is_active_member()
                    and exists (select 1 from profiles me
                                 where me.id = auth.uid() and me.section_id = a.section_id))
              then r.phone end as phone
  from public.cr_assignments a
  join public.profiles p on p.id = a.user_id
  left join public.cr_requests r on r.id = a.request_id;
