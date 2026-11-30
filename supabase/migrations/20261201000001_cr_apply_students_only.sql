-- Only students apply for CR access (pilot feedback, 2026-12-01).
--
-- Teachers saw "Apply for CR access" and could send a request. The apps now
-- show the link and the form to students only; here the server refuses a
-- request from any other account (hint 'student'), through the function and
-- through a direct insert. Requests already sent are left as they are: the
-- admin rejects them on the CR requests page.
-- apply_for_cr is copied from 20261129000003_cr_contact_and_photos.sql; only
-- the account type check is new.

create or replace function public.apply_for_cr(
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
  if (select account_type from profiles where id = auth.uid()) is distinct from 'student' then
    raise exception 'Only students can apply for CR access' using hint = 'student';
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

drop policy "cr req apply" on public.cr_requests;
create policy "cr req apply" on public.cr_requests for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending' and public.is_active_member()
              and exists (select 1 from public.profiles p
                           where p.id = auth.uid() and p.account_type = 'student'));
