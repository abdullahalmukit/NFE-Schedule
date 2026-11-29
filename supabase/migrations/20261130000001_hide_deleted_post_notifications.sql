-- Deleted posts leave the inbox (pilot feedback, 2026-11-30).
--
-- A notice, exam / deadline or class change that is deleted (deleted_at set)
-- kept its notification in everyone's in-app list. Now the list skips any
-- notification whose post is deleted, so deleting a post also takes its
-- notification away (on the next refresh). Events without a post (routine
-- published, CR status, admin notification-only notices) are unchanged.
-- Replaces one function; no table or data changes.

create or replace function public.my_notifications(p_limit int default 50)
returns table (id uuid, kind text, title text, body text, data jsonb, created_at timestamptz, read boolean)
language sql stable security definer set search_path = public as $$
  select e.id, e.kind, e.title, e.body, e.data, e.created_at,
         exists (select 1 from notification_reads r where r.event_id = e.id and r.user_id = auth.uid())
    from notification_events e
   where e.created_at > now() - interval '60 days'
     and not exists (
       select 1 from notices n
        where e.data->>'table' = 'notices' and n.id = (e.data->>'id')::uuid and n.deleted_at is not null
       union all
       select 1 from academic_events a
        where e.data->>'table' = 'academic_events' and a.id = (e.data->>'id')::uuid and a.deleted_at is not null
       union all
       select 1 from class_exceptions x
        where e.data->>'table' = 'class_exceptions' and x.id = (e.data->>'id')::uuid and x.deleted_at is not null)
     and auth.uid() in (select public.event_recipients(e.id))
   order by e.created_at desc limit least(greatest(p_limit, 1), 200)
$$;
revoke execute on function public.my_notifications(int) from public, anon;
grant execute on function public.my_notifications(int) to authenticated;
