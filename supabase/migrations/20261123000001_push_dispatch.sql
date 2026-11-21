-- push-notifications (NT-2, NT-3; docs/ARCHITECTURE.md §3.2).
-- Every new notification_events row calls the Edge Function push-dispatch
-- through pg_net; a pg_cron job retries events that were not sent. The
-- function URL and shared secret live in Vault (names push_dispatch_url and
-- push_dispatch_secret); until both exist nothing is called and posting still
-- works. Texts are built per reader language from notifications.templates
-- (packages/core/src/notifications/texts.ts), so events carry structured data.

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- ---------------------------------------------------------------- dispatch bookkeeping
alter table public.notification_events
  add column dispatch_attempts   integer not null default 0,
  add column dispatch_started_at timestamptz;

create index notification_events_pending on public.notification_events (created_at)
  where dispatched_at is null;

-- Events written before push existed are not sent now (they are still in the in-app list).
update public.notification_events
   set dispatched_at = now(), dispatch_log = '{"skipped": "created before push was set up"}'
 where dispatched_at is null;

-- ---------------------------------------------------------------- template texts (new shape)
-- Old shape {routine_published: {en, bn}} becomes {key: {title: {en, bn}, body: {en, bn}}};
-- the admin's routine text is kept as its body. Same value as DEFAULT_NOTIFICATION_TEMPLATES.
update public.app_settings
   set value = jsonb_set(
     '{"routine_published": {"title": {"en": "Routine updated", "bn": "রুটিন আপডেট হয়েছে"}, "body": {"en": "Your class routine has changed. Tap to see what changed.", "bn": "আপনার ক্লাস রুটিন পরিবর্তন হয়েছে। কী বদলেছে দেখতে ট্যাপ করুন।"}}, "routine_ready": {"title": {"en": "Your routine is live", "bn": "আপনার রুটিন চালু হয়েছে"}, "body": {"en": "Pick your section to see your classes.", "bn": "ক্লাস দেখতে আপনার সেকশন বেছে নিন।"}}, "class_cancelled": {"title": {"en": "Class cancelled", "bn": "ক্লাস বাতিল"}, "body": {"en": "{course} · {date} · {note}", "bn": "{course} · {date} · {note}"}}, "class_rescheduled": {"title": {"en": "Class rescheduled", "bn": "ক্লাসের সময় বদলেছে"}, "body": {"en": "{course} · {date} → {new_date} {time} · {note}", "bn": "{course} · {date} → {new_date} {time} · {note}"}}, "class_room_change": {"title": {"en": "Room changed", "bn": "রুম বদলেছে"}, "body": {"en": "{course} · {date} · {room} · {note}", "bn": "{course} · {date} · {room} · {note}"}}, "class_makeup": {"title": {"en": "Makeup class", "bn": "মেকআপ ক্লাস"}, "body": {"en": "{course} · {new_date} {time} · {room} · {note}", "bn": "{course} · {new_date} {time} · {room} · {note}"}}, "notice": {"title": {"en": "{title}", "bn": "{title}"}, "body": {"en": "{body}", "bn": "{body}"}}, "academic_event": {"title": {"en": "{event_kind}: {title}", "bn": "{event_kind}: {title}"}, "body": {"en": "{course} · {date} {time} · {room}", "bn": "{course} · {date} {time} · {room}"}}, "cr_approved": {"title": {"en": "CR access approved", "bn": "সিআর অনুমোদন পেয়েছেন"}, "body": {"en": "{note}", "bn": "{note}"}}, "cr_rejected": {"title": {"en": "CR request not approved", "bn": "সিআর আবেদন অনুমোদিত হয়নি"}, "body": {"en": "{note}", "bn": "{note}"}}, "signup_approved": {"title": {"en": "Your account is approved", "bn": "আপনার অ্যাকাউন্ট অনুমোদিত হয়েছে"}, "body": {"en": "You can now open your routine.", "bn": "এখন আপনি আপনার রুটিন দেখতে পারবেন।"}}, "signup_rejected": {"title": {"en": "Your account was not approved", "bn": "আপনার অ্যাকাউন্ট অনুমোদিত হয়নি"}, "body": {"en": "{note}", "bn": "{note}"}}}'::jsonb,
     '{routine_published,body}', value->'routine_published'),
       description = 'Push notification texts (title and text per kind, English and Bangla)'
 where key = 'notifications.templates' and value->'routine_published' ? 'en';

-- ---------------------------------------------------------------- richer event data
-- Same events as before (titles and bodies unchanged, in English); data now
-- carries what the templates need: course, date, new_date, time, room, note,
-- event_kind, title.
create or replace function public.notify_on_post() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_title text; v_body text; v_target jsonb; v_data jsonb;
  v_course text; v_room text; v_time time;
begin
  if tg_table_name = 'class_exceptions' then
    v_title := case new.type when 'cancelled' then 'Class cancelled' when 'makeup' then 'Makeup class'
                             when 'room_change' then 'Room changed' else 'Class rescheduled' end;
    v_body  := coalesce(new.note, to_char(new.date, 'Dy DD Mon'));
    v_target := case when new.lab_group_id is not null
                     then jsonb_build_object('lab_group_ids', jsonb_build_array(new.lab_group_id))
                     else jsonb_build_object('section_ids', jsonb_build_array(new.section_id)) end;
    select c.code into v_course from courses c
     where c.id = coalesce(new.course_id, (select course_id from class_slots where id = new.class_slot_id));
    select b.code || ': ' || r.number into v_room from rooms r join buildings b on b.id = r.building_id
     where r.id = new.new_room_id;
    v_time := coalesce(new.new_start, (select start_time from time_slots where id = new.new_time_slot_id));
    v_data := jsonb_strip_nulls(jsonb_build_object(
      'type', new.type, 'course', v_course, 'date', new.date, 'new_date', new.new_date,
      'time', to_char(v_time, 'HH24:MI'), 'room', v_room, 'note', nullif(trim(coalesce(new.note, '')), '')));
  elsif tg_table_name = 'notices' then
    v_title := new.title; v_body := left(new.body, 140);
    v_target := case new.scope
      when 'department' then '{"all": true}'::jsonb
      when 'batch'      then jsonb_build_object('batch_ids', jsonb_build_array(new.batch_id))
      when 'lab_group'  then jsonb_build_object('lab_group_ids', jsonb_build_array(new.lab_group_id))
      else jsonb_build_object('section_ids', jsonb_build_array(new.section_id)) end;
    v_data := '{}'::jsonb;
  else -- academic_events
    v_title := initcap(replace(new.kind::text, '_', ' ')) || ': ' || new.title;
    v_body  := to_char(new.date, 'Dy DD Mon');
    v_target := case when new.lab_group_id is not null
                     then jsonb_build_object('lab_group_ids', jsonb_build_array(new.lab_group_id))
                     else jsonb_build_object('section_ids', jsonb_build_array(new.section_id)) end;
    select code into v_course from courses where id = new.course_id;
    select b.code || ': ' || r.number into v_room from rooms r join buildings b on b.id = r.building_id
     where r.id = new.room_id;
    v_data := jsonb_strip_nulls(jsonb_build_object(
      'event_kind', new.kind, 'title', new.title, 'course', v_course, 'date', new.date,
      'time', case when new.in_class_time then null else to_char(new.start_time, 'HH24:MI') end,
      'room', v_room));
  end if;
  insert into notification_events (kind, title, body, data, target, created_by)
  values (case tg_table_name when 'class_exceptions' then 'class_exception'
                             when 'notices' then 'notice' else 'academic_event' end,
          v_title, v_body,
          v_data || jsonb_build_object('id', new.id, 'table', tg_table_name),
          v_target, auth.uid());
  return new;
end $$;

-- ---------------------------------------------------------------- push tokens (phone and browser)
-- A device registers its token after sign-in (or as a guest). The token is
-- unique: a phone that changes account moves its token to the new user.
create or replace function public.register_push_token(
  p_token text, p_kind text, p_platform text default null, p_app_version text default null
) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_kind not in ('expo', 'webpush') then raise exception 'Unknown token kind'; end if;
  if p_token is null or length(p_token) < 10 or length(p_token) > 4000 then
    raise exception 'Invalid push token';
  end if;
  insert into push_tokens (user_id, token, kind, platform, app_version, last_seen)
  values (auth.uid(), p_token, p_kind, left(p_platform, 20), left(p_app_version, 40), now())
  on conflict (token) do update
     set user_id = excluded.user_id, kind = excluded.kind, platform = excluded.platform,
         app_version = excluded.app_version, last_seen = now();
end $$;

-- Sign-out removes the device's token (knowing the token is the proof).
create or replace function public.unregister_push_token(p_token text) returns void
language sql security definer set search_path = public as $$
  delete from push_tokens where token = p_token and (user_id is null or user_id = auth.uid())
$$;

revoke execute on function public.register_push_token(text, text, text, text) from public;
revoke execute on function public.unregister_push_token(text) from public;
grant execute on function public.register_push_token(text, text, text, text) to anon, authenticated;
grant execute on function public.unregister_push_token(text) to anon, authenticated;

-- ---------------------------------------------------------------- in-app list (N-13)
-- Last 60 days only; recipients are resolved per event as for push.
create or replace function public.my_notifications(p_limit int default 50)
returns table (id uuid, kind text, title text, body text, data jsonb, created_at timestamptz, read boolean)
language sql stable security definer set search_path = public as $$
  select e.id, e.kind, e.title, e.body, e.data, e.created_at,
         exists (select 1 from notification_reads r where r.event_id = e.id and r.user_id = auth.uid())
    from notification_events e
   where e.created_at > now() - interval '60 days'
     and auth.uid() in (select public.event_recipients(e.id))
   order by e.created_at desc limit least(greatest(p_limit, 1), 200)
$$;
revoke execute on function public.my_notifications(int) from public, anon;
grant execute on function public.my_notifications(int) to authenticated;

-- Marks events read for the caller (only events they received).
create or replace function public.mark_notifications_read(p_ids uuid[]) returns void
language sql security definer set search_path = public as $$
  insert into notification_reads (user_id, event_id)
  select auth.uid(), e.id from notification_events e
   where e.id = any(p_ids) and auth.uid() in (select public.event_recipients(e.id))
  on conflict do nothing
$$;
revoke execute on function public.mark_notifications_read(uuid[]) from public, anon;
grant execute on function public.mark_notifications_read(uuid[]) to authenticated;

-- ---------------------------------------------------------------- used by push-dispatch (service role)
-- Takes events to send: one by id (trigger) or every pending one (retry). An
-- event taken less than 5 minutes ago is skipped, so the trigger call and the
-- retry job never send it twice; after 5 attempts or 2 days it is given up.
create or replace function public.claim_notification_events(p_event uuid default null, p_limit int default 20)
returns setof public.notification_events
language sql security definer set search_path = public as $$
  update notification_events e
     set dispatch_started_at = now(), dispatch_attempts = e.dispatch_attempts + 1
   where e.id in (
     select id from notification_events
      where dispatched_at is null and dispatch_attempts < 5
        and created_at > now() - interval '2 days'
        and (p_event is null or id = p_event)
        and (dispatch_started_at is null or dispatch_started_at < now() - interval '5 minutes')
      order by created_at
      limit p_limit
      for update skip locked)
  returning e.*
$$;

-- Devices of an event's recipients with each reader's language. The author is
-- not sent their own post. Guest devices get department-wide events.
create or replace function public.event_push_targets(p_event uuid)
returns table (token text, kind text, locale text)
language sql stable security definer set search_path = public as $$
  with e as (select * from notification_events where id = p_event)
  select t.token, t.kind, p.locale
    from push_tokens t
    join profiles p on p.id = t.user_id
   where t.user_id in (select public.event_recipients(p_event))
     and t.user_id is distinct from (select created_by from e)
  union all
  select t.token, t.kind,
         coalesce((select value #>> '{}' from app_settings where key = 'i18n.default_locale'), 'en')
    from push_tokens t, e
   where t.user_id is null and coalesce((e.target->>'all')::boolean, false)
$$;

revoke execute on function public.claim_notification_events(uuid, int) from public, anon, authenticated;
revoke execute on function public.event_push_targets(uuid) from public, anon, authenticated;
grant execute on function public.claim_notification_events(uuid, int) to service_role;
grant execute on function public.event_push_targets(uuid) to service_role;

-- ---------------------------------------------------------------- call the Edge Function
create or replace function public.call_push_dispatch(p_body jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare v_url text; v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'push_dispatch_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'push_dispatch_secret';
  if v_url is null or v_secret is null then return; end if;  -- not set up yet
  perform net.http_post(
    url := v_url,
    body := p_body,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-dispatch-secret', v_secret),
    timeout_milliseconds := 10000);
end $$;
revoke execute on function public.call_push_dispatch(jsonb) from public, anon, authenticated;

-- The request is queued in the same transaction, so it is sent only if the post is saved.
create or replace function public.dispatch_notification_event() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform call_push_dispatch(jsonb_build_object('event_id', new.id));
  return null;
exception when others then
  return null;  -- never block a post; the retry job sends it
end $$;

create trigger dispatch_push after insert on public.notification_events
  for each row execute function public.dispatch_notification_event();

-- Every 5 minutes: if anything is still unsent, ask the function to retry.
create or replace function public.retry_push_dispatch() returns void
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from notification_events
              where dispatched_at is null and dispatch_attempts < 5
                and created_at > now() - interval '2 days') then
    perform call_push_dispatch('{"retry": true}'::jsonb);
  end if;
end $$;
revoke execute on function public.retry_push_dispatch() from public, anon, authenticated;

select cron.schedule('push-dispatch-retry', '*/5 * * * *', 'select public.retry_push_dispatch()');
