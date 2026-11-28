-- Pilot feedback (2026-11-29): CR contact and account photos.
--
-- 1. A CR application needs a phone and an email (CR-1). The email is a
--    contact address the student types (prefilled with the account email).
-- 2. The CR list (N-19) opens a CR's profile: photo, name, section, phone and
--    email, for every signed-in member (not only the CR's own section). The
--    apply screen tells students that their phone and email are shown there.
-- 3. The photo of the email account (Google) is everyone's default photo: a
--    profile without a photo takes it whenever the account's data has one
--    (later sign-ins too), and a teacher without an uploaded photo shows the
--    photo of the account linked to their faculty record.
-- Additive: one new nullable column, two views gain columns at the end, one
-- function gains a parameter; no data is removed.

-- ---------------------------------------------------------------- 1. CR application
alter table public.cr_requests add column email text;

drop function public.apply_for_cr(uuid, text, text);
create function public.apply_for_cr(
  p_section uuid, p_message text default null, p_phone text default null, p_email text default null
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_policy jsonb := coalesce((select value from app_settings where key = 'cr.policy'), '{}');
  v_msg text := nullif(trim(coalesce(p_message, '')), '');
  v_phone text := nullif(trim(coalesce(p_phone, '')), '');
  v_email text := nullif(lower(trim(coalesce(p_email, ''))), '');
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
  if v_phone is null or v_phone !~ '^\+?[0-9]{7,20}$' then
    raise exception 'Enter your phone number' using hint = 'phone';
  end if;
  if v_email is null or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter your email address' using hint = 'email';
  end if;
  if length(v_msg) > 500 or length(v_phone) > 20 or length(v_email) > 254 then
    raise exception 'Message, phone or email is too long' using hint = 'long';
  end if;
  if is_cr_of(p_section) then
    raise exception 'You are already CR of this section' using hint = 'already';
  end if;
  insert into cr_requests (user_id, section_id, semester_id, message, phone, email)
  values (auth.uid(), p_section, active_semester_id(), v_msg, v_phone, v_email)
  returning id into v_id;
  return v_id;
exception when unique_violation then
  raise exception 'You already have a pending request for this section' using hint = 'pending';
end $$;
revoke execute on function public.apply_for_cr(uuid, text, text, text) from public, anon;
grant execute on function public.apply_for_cr(uuid, text, text, text) to authenticated;

-- ---------------------------------------------------------------- 2. CR list profile
-- Same columns first (a view keeps its column order); email and photo added.
-- Phone and email: every active member and CR admins (was: the CR's section).
create or replace view public.section_crs as
  select a.section_id, a.semester_id, p.id as user_id, p.full_name, a.updated_at,
         coalesce(a.deleted_at, a.revoked_at) as deleted_at, a.sync_version,
         case when public.has_admin_area('cr') or public.is_active_member() then r.phone end as phone,
         case when public.has_admin_area('cr') or public.is_active_member() then r.email end as email,
         case when public.is_active_member() then p.avatar_url end as avatar_url
  from public.cr_assignments a
  join public.profiles p on p.id = a.user_id
  left join public.cr_requests r on r.id = a.request_id;

-- ---------------------------------------------------------------- 3. photos
-- A teacher without an uploaded photo shows the linked account's photo.
create or replace view public.faculty_directory as
  select f.id, f.initial, d.code as department, f.full_name, f.designation, f.is_guest,
         f.status, f.photo_path,
         case when public.is_active_member() and (f.contact_visibility->>'email')::boolean       then f.email end       as email,
         case when public.is_active_member() and (f.contact_visibility->>'phone')::boolean       then f.phone end       as phone,
         case when public.is_active_member() and (f.contact_visibility->>'office_room')::boolean then f.office_room end as office_room,
         case when public.is_active_member() then f.consultation_hours end as consultation_hours,
         f.updated_at, f.deleted_at, f.sync_version,
         case when public.is_active_member() then
           (select p.avatar_url from public.profiles p
             where p.faculty_id = f.id and p.deleted_at is null and p.avatar_url is not null
             order by p.created_at limit 1) end as account_photo
  from public.faculty f left join public.departments d on d.id = f.department_id;

-- The account's photo (Google: avatar_url or picture) fills an empty profile photo.
create or replace function public.fill_profile_photo() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_photo text := nullif(coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture'), '');
begin
  if v_photo is not null then
    update profiles set avatar_url = v_photo where id = new.id and avatar_url is null;
  end if;
  return new;
end $$;
revoke execute on function public.fill_profile_photo() from public, anon, authenticated;

create trigger fill_profile_photo after update of raw_user_meta_data on auth.users
  for each row execute function public.fill_profile_photo();

-- Accounts that already have a photo in their data but not on the profile.
update public.profiles p
   set avatar_url = nullif(coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture'), '')
  from auth.users u
 where u.id = p.id and p.avatar_url is null
   and nullif(coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture'), '') is not null;

-- ---------------------------------------------------------------- 4. send the rows again
-- Phones and browsers already hold CR and teacher rows without the new columns
-- (email, photo). A new sync_version sends them once more. No audit entry:
-- nothing was edited.
alter table public.cr_assignments disable trigger audit_row;
update public.cr_assignments set sync_version = nextval('public.sync_seq');
alter table public.cr_assignments enable trigger audit_row;

alter table public.faculty disable trigger audit_row;
update public.faculty set sync_version = nextval('public.sync_seq');
alter table public.faculty enable trigger audit_row;
