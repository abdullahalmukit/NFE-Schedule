-- ME-2 / ME-3: attendance marks and notes are private, and the phone's
-- outbox writes work: a removed mark (soft delete) can be marked again by
-- upserting the same id, while a second row for the same class and date is
-- refused by attendance_unique (why the app uses one fixed id per class/date).
do $$
declare st uuid; other uuid; v uuid; slot uuid; mark uuid := gen_random_uuid(); err text; n int;
begin
  st := pg_temp.new_user('pe.student@example.test');
  other := pg_temp.new_user('pe.other@example.test');
  update profiles set batch_id = pg_temp.id('batch'), section_id = pg_temp.id('sec_a') where id in (st, other);

  insert into routine_versions (semester_id, label, source, status)
  values (pg_temp.id('semester'), 'T1', 'manual', 'draft') returning id into v;
  insert into time_slots (semester_id, position, start_time, end_time)
  values (pg_temp.id('semester'), 1, '08:20', '09:50');
  insert into class_slots (version_id, section_id, course_id, section_label, day, time_slot_id, span)
  select v, pg_temp.id('sec_a'), pg_temp.id('course'), 'A', 0, ts.id, 1
    from time_slots ts where ts.semester_id = pg_temp.id('semester') order by ts.position limit 1
  returning id into slot;

  perform pg_temp.login(st);
  -- Outbox upsert = insert ... on conflict (id) do update.
  insert into attendance_records (id, user_id, class_slot_id, course_id, date, status, deleted_at)
  values (mark, st, slot, pg_temp.id('course'), current_date - 1, 'attended', null)
  on conflict (id) do update set status = excluded.status, deleted_at = excluded.deleted_at;
  -- Outbox delete = soft delete.
  update attendance_records set deleted_at = now() where id = mark;
  insert into attendance_records (id, user_id, class_slot_id, course_id, date, status, deleted_at)
  values (mark, st, slot, pg_temp.id('course'), current_date - 1, 'missed', null)
  on conflict (id) do update set status = excluded.status, deleted_at = excluded.deleted_at;
  perform pg_temp.ok('a removed mark can be marked again with the same id',
    (select status = 'missed' and deleted_at is null from attendance_records where id = mark));

  err := null;
  begin
    insert into attendance_records (user_id, class_slot_id, course_id, date, status)
    values (st, slot, pg_temp.id('course'), current_date - 1, 'attended');
  exception when unique_violation then err := sqlerrm;
  end;
  perform pg_temp.ok('a second row for the same class and date is refused', err is not null,
    coalesce(err, 'inserted'));

  insert into notes (id, user_id, course_id, title, body, deleted_at)
  values (gen_random_uuid(), st, pg_temp.id('course'), 'Lab 2', 'bring coat', null)
  on conflict (id) do update set body = excluded.body;

  err := null;
  begin
    insert into notes (user_id, body) values (other, 'not mine');
  exception when others then err := sqlerrm;
  end;
  perform pg_temp.ok('a note cannot be written for someone else', err is not null, coalesce(err, 'inserted'));
  perform pg_temp.logout();

  perform pg_temp.login(other);
  select count(*) into n from attendance_records where user_id = st;
  perform pg_temp.ok('another student cannot read the marks', n = 0, n::text);
  select count(*) into n from notes where user_id = st;
  perform pg_temp.ok('another student cannot read the notes', n = 0, n::text);
  perform pg_temp.logout();

  perform pg_temp.login(st);
  select jsonb_array_length(sync_pull(0)->'attendance_records') into n;
  perform pg_temp.ok('sync_pull gives the student their own marks', n = 1, n::text);
  perform pg_temp.logout();
end $$;
