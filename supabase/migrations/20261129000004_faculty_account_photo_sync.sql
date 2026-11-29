-- Teacher photos from their email account (pilot feedback, 2026-11-29).
--
-- `faculty_directory.account_photo` (20261129000003) shows the Google photo of
-- the account linked to a faculty record. Phones and browsers only pull a
-- faculty row again when its sync_version changes, so a teacher who signs in
-- for the first time (or whose Google photo changes) stayed without a photo
-- until an admin edited the record. Now any change to a linked account's photo
-- or link sends the faculty row again.
-- Additive: one function, one trigger; no data is changed or removed.

create or replace function public.resend_faculty_photo() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_old uuid; -- the previous link (updates only; OLD is never read on insert)
begin
  if tg_op = 'UPDATE' then
    if old.avatar_url is not distinct from new.avatar_url
       and old.faculty_id is not distinct from new.faculty_id
       and old.deleted_at is not distinct from new.deleted_at then
      return new;
    end if;
    v_old := old.faculty_id;
  end if;
  -- touch_row gives the row a new sync_version (and updated_at).
  update faculty set sync_version = nextval('public.sync_seq')
   where id = v_old or id = new.faculty_id;
  return new;
end $$;
revoke execute on function public.resend_faculty_photo() from public, anon, authenticated;

create trigger resend_faculty_photo
  after insert or update of avatar_url, faculty_id, deleted_at on public.profiles
  for each row execute function public.resend_faculty_photo();
