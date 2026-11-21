-- RT-7 / RT-8: active members read archived versions of the active semester and their
-- classes (for "What changed"); drafts, other semesters, guests and pending accounts do not.
do $$
declare
  stu uuid; pend uuid; ts uuid; ts_old uuid; old_sem uuid;
  v_arch uuid; v_cur uuid; v_draft uuid; v_other uuid;
  s_arch uuid; s_cur uuid; s_draft uuid; s_other uuid;
  n_v int; n_s int; pulled jsonb;
begin
  stu := pg_temp.new_user('av.student@example.test');   -- created while auto_register is on
  update profiles set section_id = pg_temp.id('sec_a') where id = stu;
  -- The profile guard keeps status unchanged, so a pending account is made the real way.
  update app_settings set value = jsonb_set(value, '{auto_register}', 'false') where key = 'auth.signup';
  pend := pg_temp.new_user('av.pending@example.test');
  perform pg_temp.ok('test setup: one active and one pending account',
    (select status = 'active' from profiles where id = stu)
    and (select status = 'pending' from profiles where id = pend));

  insert into time_slots (semester_id, position, start_time, end_time)
  values (pg_temp.id('semester'), 18, '08:20', '09:50') returning id into ts;

  -- Classes can only be added to a draft, so each version starts as one.
  insert into routine_versions (semester_id, label, source, status)
  values (pg_temp.id('semester'), 'AV1', 'import', 'draft') returning id into v_arch;
  insert into class_slots (version_id, section_id, course_id, section_label, day, time_slot_id)
  values (v_arch, pg_temp.id('sec_a'), pg_temp.id('course'), 'A', 0, ts) returning id into s_arch;
  update routine_versions set status = 'archived', effective_from = current_date - 20,
         published_at = now() - interval '20 days' where id = v_arch;

  insert into routine_versions (semester_id, label, source, status)
  values (pg_temp.id('semester'), 'AV2', 'import', 'draft') returning id into v_cur;
  insert into class_slots (version_id, section_id, course_id, section_label, day, time_slot_id)
  values (v_cur, pg_temp.id('sec_a'), pg_temp.id('course'), 'A', 1, ts) returning id into s_cur;
  update routine_versions set status = 'published', effective_from = current_date - 5,
         published_at = now() - interval '5 days' where id = v_cur;

  insert into routine_versions (semester_id, label, source, status)
  values (pg_temp.id('semester'), 'AV3', 'manual', 'draft') returning id into v_draft;
  insert into class_slots (version_id, section_id, course_id, section_label, day, time_slot_id)
  values (v_draft, pg_temp.id('sec_a'), pg_temp.id('course'), 'A', 2, ts) returning id into s_draft;

  -- An archived version of an older, inactive semester.
  insert into semesters (name, is_active) values ('TEST old semester', false) returning id into old_sem;
  insert into time_slots (semester_id, position, start_time, end_time)
  values (old_sem, 1, '08:20', '09:50') returning id into ts_old;
  insert into routine_versions (semester_id, label, source, status)
  values (old_sem, 'AV0', 'import', 'draft') returning id into v_other;
  insert into class_slots (version_id, section_id, course_id, section_label, day, time_slot_id)
  values (v_other, pg_temp.id('sec_a'), pg_temp.id('course'), 'A', 0, ts_old) returning id into s_other;
  update routine_versions set status = 'archived', published_at = now() - interval '200 days'
   where id = v_other;

  -- Active student
  perform pg_temp.login(stu);
  select count(*) into n_v from routine_versions where id in (v_arch, v_cur);
  select count(*) into n_s from class_slots where id in (s_arch, s_cur);
  perform pg_temp.ok('a student reads the archived and the current version with their classes',
    n_v = 2 and n_s = 2, format('versions=%s slots=%s', n_v, n_s));
  select count(*) into n_v from routine_versions where id = v_draft;
  select count(*) into n_s from class_slots where id = s_draft;
  perform pg_temp.ok('a student still cannot see a draft or its classes', n_v = 0 and n_s = 0,
    format('versions=%s slots=%s', n_v, n_s));
  select count(*) into n_v from routine_versions where id = v_other;
  select count(*) into n_s from class_slots where id = s_other;
  perform pg_temp.ok('archived versions of other semesters stay hidden', n_v = 0 and n_s = 0,
    format('versions=%s slots=%s', n_v, n_s));
  pulled := public.sync_pull(0);
  perform pg_temp.ok('sync_pull sends the archived version, its status and its classes to the phone',
    (pulled -> 'routine_versions') @> jsonb_build_array(jsonb_build_object('id', v_arch, 'status', 'archived'))
    and (pulled -> 'class_slots') @> jsonb_build_array(jsonb_build_object('id', s_arch))
    and not (pulled -> 'class_slots') @> jsonb_build_array(jsonb_build_object('id', s_draft)));
  perform pg_temp.logout();

  -- Pending account
  perform pg_temp.login(pend);
  select count(*) into n_v from routine_versions where id = v_arch;
  select count(*) into n_s from class_slots where id = s_arch;
  perform pg_temp.logout();
  perform pg_temp.ok('a pending account does not read archived versions', n_v = 0 and n_s = 0,
    format('versions=%s slots=%s', n_v, n_s));

  -- Guest
  perform pg_temp.guest();
  select count(*) into n_v from routine_versions where id = v_arch;
  select count(*) into n_s from class_slots where id = s_arch;
  perform pg_temp.logout();
  perform pg_temp.ok('a guest does not read archived versions', n_v = 0 and n_s = 0,
    format('versions=%s slots=%s', n_v, n_s));
  perform pg_temp.guest();
  select count(*) into n_v from routine_versions where id = v_cur;
  perform pg_temp.logout();
  perform pg_temp.ok('a guest still reads the published version', n_v = 1, format('versions=%s', n_v));
end $$;
