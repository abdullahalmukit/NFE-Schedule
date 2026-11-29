-- Teacher notifications: a teacher gets posts about a course they teach to
-- that section (whole section, one lab group, or a course notice), not posts
-- about other courses or section notices that name no course; other section
-- events (routine published) still reach the section's teachers.
do $$
declare
  t1 uuid; t2 uuid; st uuid; f1 uuid; f2 uuid; c2 uuid; v uuid; ts uuid; lg uuid; ev uuid; post uuid;
begin
  insert into faculty (initial, full_name, email) values ('TNA', 'Teacher One', 'tn.one@example.test')
  returning id into f1;
  insert into faculty (initial, full_name, email) values ('TNB', 'Teacher Two', 'tn.two@example.test')
  returning id into f2;
  t1 := pg_temp.new_user('tn.one@example.test');
  t2 := pg_temp.new_user('tn.two@example.test');
  st := pg_temp.new_user('tn.student@example.test');
  update profiles set batch_id = pg_temp.id('batch'), section_id = pg_temp.id('sec_a') where id = st;

  insert into courses (code, title) values ('TEST-0002', 'Other course') returning id into c2;
  insert into lab_groups (section_id, name) values (pg_temp.id('sec_a'), 'A1') returning id into lg;
  insert into time_slots (semester_id, position, start_time, end_time)
  values (pg_temp.id('semester'), 18, '10:00', '11:30') returning id into ts;
  insert into routine_versions (semester_id, label, source, status)
  values (pg_temp.id('semester'), 'TN', 'manual', 'draft') returning id into v;
  -- Teacher One: the test course in section A; Teacher Two: the other course.
  -- Teacher Two takes lab group A1.
  insert into class_slots (version_id, section_id, lab_group_id, course_id, section_label, day, time_slot_id, faculty_id)
  values (v, pg_temp.id('sec_a'), null, pg_temp.id('course'), 'A', 0, ts, f1),
         (v, pg_temp.id('sec_a'), lg, c2, 'A', 1, ts, f2);
  update routine_versions set status = 'published', published_at = now() where id = v;

  -- Exam for the test course, whole section.
  insert into academic_events (section_id, course_id, kind, title, date, in_class_time, created_by)
  values (pg_temp.id('sec_a'), pg_temp.id('course'), 'quiz', 'Quiz', current_date + 3, true, st)
  returning id into post;
  select id into ev from notification_events where data->>'id' = post::text;
  perform pg_temp.ok('the course teacher gets an exam of their course', t1 in (select event_recipients(ev)));
  perform pg_temp.ok('another course''s teacher does not', t2 not in (select event_recipients(ev)));
  perform pg_temp.ok('the section''s student still does', st in (select event_recipients(ev)));

  -- Notice to one lab group about the other course.
  insert into notices (title, body, scope, section_id, lab_group_id, course_id, author_id, author_role)
  values ('Lab', 'Bring aprons', 'lab_group', pg_temp.id('sec_a'), lg, c2, st, 'cr')
  returning id into post;
  select id into ev from notification_events where data->>'id' = post::text;
  perform pg_temp.ok('a lab group post reaches its course teacher', t2 in (select event_recipients(ev)));
  perform pg_temp.ok('a lab group post skips other teachers', t1 not in (select event_recipients(ev)));

  -- Notice to one lab group, no course: the teachers of that lab group.
  insert into notices (title, body, scope, section_id, lab_group_id, author_id, author_role)
  values ('Lab 2', 'Report due', 'lab_group', pg_temp.id('sec_a'), lg, st, 'cr')
  returning id into post;
  select id into ev from notification_events where data->>'id' = post::text;
  perform pg_temp.ok('a lab group notice with no course reaches the lab''s teacher',
    t2 in (select event_recipients(ev)) and t1 not in (select event_recipients(ev)));

  -- Section notice without a course: students only.
  insert into notices (title, body, scope, section_id, author_id, author_role)
  values ('Meeting', 'CR meeting', 'section', pg_temp.id('sec_a'), st, 'cr')
  returning id into post;
  select id into ev from notification_events where data->>'id' = post::text;
  perform pg_temp.ok('a section notice with no course skips teachers',
    t1 not in (select event_recipients(ev)) and t2 not in (select event_recipients(ev)));
  perform pg_temp.ok('a section notice with no course reaches students', st in (select event_recipients(ev)));

  -- Not a post (e.g. routine published): every teacher of the section.
  insert into notification_events (kind, title, body, target)
  values ('routine_published', 'New routine', 'x', jsonb_build_object('section_ids', jsonb_build_array(pg_temp.id('sec_a'))))
  returning id into ev;
  perform pg_temp.ok('a routine event reaches every teacher of the section',
    t1 in (select event_recipients(ev)) and t2 in (select event_recipients(ev)));
end $$;
