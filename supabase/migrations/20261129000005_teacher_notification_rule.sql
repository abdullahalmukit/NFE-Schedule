-- Teacher notifications (pilot feedback, 2026-11-29).
--
-- Before: a teacher got every notice, exam and class change of every section
-- they teach, also those about other teachers' courses, and nothing posted to
-- a lab group alone (not even for the lab they teach).
-- Now a teacher gets:
--   * department-wide events and events addressed to them, as before;
--   * a notice, exam / deadline or class change only when it is about a
--     course they teach to that section, whether it was posted to the whole
--     section, one lab group of it, or as a course notice;
--   * a lab group post that names no course when they take that lab group;
--   * other section events (new routine published) for the sections they
--     teach this semester, as before.
-- A section notice that names no course goes to the section's students only.
-- Students: unchanged. Only this semester's published classes count (the same
-- rule as posting, `teaches_section`).
-- Replaces one function; no table or data changes.

create or replace function public.event_recipients(p_event uuid) returns setof uuid
language sql stable security definer set search_path = public as $$
  with e as (select target, data from notification_events where id = p_event),
  sec as (select (jsonb_array_elements_text(coalesce(target->'section_ids','[]')))::uuid id from e),
  lab as (select (jsonb_array_elements_text(coalesce(target->'lab_group_ids','[]')))::uuid id from e),
  bat as (select (jsonb_array_elements_text(coalesce(target->'batch_ids','[]')))::uuid id from e),
  usr as (select (jsonb_array_elements_text(coalesce(target->'user_ids','[]')))::uuid id from e),
  -- sections reached: named ones and the sections of named lab groups
  reach as (select id from sec union select section_id from lab_groups where id in (select id from lab)),
  -- the post behind the event (notify_on_post stores its table and id)
  post as (select e.data->>'table' as tbl, (e.data->>'id')::uuid as id from e where e.data ? 'table'),
  -- the course the post is about; null = about no single course
  course as (
    select coalesce(
      (select n.course_id from notices n join post p on p.tbl = 'notices' and n.id = p.id),
      (select a.course_id from academic_events a join post p on p.tbl = 'academic_events' and a.id = p.id),
      (select coalesce(x.course_id, cs.course_id) from class_exceptions x
         join post p on p.tbl = 'class_exceptions' and x.id = p.id
         left join class_slots cs on cs.id = x.class_slot_id)) as id),
  -- this semester's published classes
  live as (
    select cs.faculty_id, cs.section_id, cs.lab_group_id, cs.course_id from class_slots cs
      join routine_versions v on v.id = cs.version_id
     where cs.deleted_at is null and cs.faculty_id is not null
       and v.status = 'published' and v.semester_id = public.active_semester_id())
  select p.id from profiles p, e
   where p.status = 'active' and (
         coalesce((e.target->>'all')::boolean, false)
      or p.section_id in (select id from sec)
      or p.lab_group_id in (select id from lab)
      or p.batch_id in (select id from bat)
      or p.id in (select id from usr)
      or exists (select 1 from extra_enrolments x
                  where x.user_id = p.id and x.deleted_at is null
                    and (x.section_id in (select id from sec) or x.lab_group_id in (select id from lab))))
  union
  select p.id from profiles p join live l on l.faculty_id = p.faculty_id
   where p.account_type = 'faculty' and p.status = 'active' and p.deleted_at is null
     and l.section_id in (select id from reach)
     and case when exists (select 1 from post)
              -- a post: the teachers of its course; with no course, the
              -- teachers of the lab groups it was posted to
              then l.course_id = (select id from course)
                   or ((select id from course) is null and l.lab_group_id in (select id from lab))
              -- anything else (routine published): teachers of the section
              else true end
$$;
revoke execute on function public.event_recipients(uuid) from anon, authenticated, public;
