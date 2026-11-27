-- ME-6 / ADM-REP-1: a student reports wrong information on a class (with the date
-- they looked at); they cannot file it as already fixed, file the same open report
-- twice, or file one while reporting is switched off. Other students do not see
-- it; a reports-area admin sees it and marks it fixed (the server records who and
-- when); an admin of another area can neither see nor change it.
do $$
declare st uuid; other uuid; adm uuid; rooms uuid; v uuid; slot uuid; rep uuid;
        err text; n int; r record;
begin
  st := pg_temp.new_user('ir.student@example.test');
  other := pg_temp.new_user('ir.other@example.test');
  adm := pg_temp.new_user('ir.admin@example.test');
  rooms := pg_temp.new_user('ir.rooms@example.test');
  insert into admin_permissions (user_id, areas) values (adm, '{reports}'), (rooms, '{rooms}');

  insert into routine_versions (semester_id, label, source, status)
  values (pg_temp.id('semester'), 'T1', 'manual', 'draft') returning id into v;
  insert into time_slots (semester_id, position, start_time, end_time)
  values (pg_temp.id('semester'), 1, '08:20', '09:50');
  insert into class_slots (version_id, section_id, course_id, section_label, day, time_slot_id, span)
  select v, pg_temp.id('sec_a'), pg_temp.id('course'), 'A', 0, ts.id, 1
    from time_slots ts where ts.semester_id = pg_temp.id('semester') order by ts.position limit 1
  returning id into slot;
  -- Reporting on (whatever the live project has set).
  update feature_flags set enabled = true, deleted_at = null where key = 'report_issue';
  update app_settings set value = jsonb_set(value, '{report_issue_enabled}', 'true')
   where key = 'support';

  perform pg_temp.login(st);
  insert into issue_reports (user_id, class_slot_id, class_date, kind, message)
  values (st, slot, current_date, 'wrong_room', 'Room is 402, not 401') returning id into rep;
  perform pg_temp.ok('a student reports a class', rep is not null);
  err := null;
  begin
    insert into issue_reports (user_id, class_slot_id, class_date, kind)
    values (st, slot, current_date, 'wrong_room');
  exception when unique_violation then err := 'duplicate';
  end;
  perform pg_temp.ok('the same open report cannot be filed twice', err = 'duplicate',
    coalesce(err, 'inserted'));
  err := null;
  begin
    insert into issue_reports (user_id, class_slot_id, class_date, kind, status)
    values (st, slot, current_date, 'wrong_time', 'fixed');
  exception when others then err := sqlerrm;
  end;
  perform pg_temp.ok('a student cannot file a report as fixed', err like '%row-level security%',
    coalesce(err, 'inserted'));
  err := null;
  begin
    insert into issue_reports (user_id, kind, message) values (st, 'other', 'no class');
  exception when others then err := sqlerrm;
  end;
  perform pg_temp.ok('a report needs a class', err like '%row-level security%',
    coalesce(err, 'inserted'));
  err := null;
  begin
    insert into issue_reports (user_id, class_slot_id, kind) values (other, slot, 'other');
  exception when others then err := sqlerrm;
  end;
  perform pg_temp.ok('a student cannot report as someone else', err like '%row-level security%',
    coalesce(err, 'inserted'));
  update issue_reports set status = 'dismissed' where id = rep;
  get diagnostics n = row_count;
  perform pg_temp.ok('a student cannot change a report''s status', n = 0, format('rows=%s', n));
  perform pg_temp.logout();

  update app_settings set value = jsonb_set(value, '{report_issue_enabled}', 'false')
   where key = 'support';
  perform pg_temp.login(st);
  err := null;
  begin
    insert into issue_reports (user_id, class_slot_id, class_date, kind)
    values (st, slot, current_date, 'wrong_teacher');
  exception when others then err := sqlerrm;
  end;
  perform pg_temp.ok('no reports while reporting is switched off', err like '%row-level security%',
    coalesce(err, 'inserted'));
  perform pg_temp.logout();
  update app_settings set value = jsonb_set(value, '{report_issue_enabled}', 'true')
   where key = 'support';

  perform pg_temp.login(other);
  select count(*) into n from issue_reports where id = rep;
  perform pg_temp.ok('other students do not see the report', n = 0, format('visible=%s', n));
  perform pg_temp.logout();

  perform pg_temp.login(rooms);
  select count(*) into n from issue_reports where id = rep;
  perform pg_temp.ok('an admin of another area does not see reports', n = 0, format('visible=%s', n));
  update issue_reports set status = 'fixed' where id = rep;
  get diagnostics n = row_count;
  perform pg_temp.ok('an admin of another area cannot resolve a report', n = 0, format('rows=%s', n));
  perform pg_temp.logout();

  perform pg_temp.login(adm);
  select count(*) into n from issue_reports where id = rep;
  perform pg_temp.ok('a reports admin sees the report', n = 1, format('visible=%s', n));
  update issue_reports set status = 'fixed', resolved_by = st where id = rep;
  perform pg_temp.logout();
  select status, resolved_by, resolved_at into r from issue_reports where id = rep;
  perform pg_temp.ok('marking it fixed records the admin and the time',
    r.status = 'fixed' and r.resolved_by = adm and r.resolved_at is not null,
    format('%s by %s at %s', r.status, r.resolved_by, r.resolved_at));

  perform pg_temp.login(adm);
  update issue_reports set status = 'open' where id = rep;
  perform pg_temp.logout();
  select status, resolved_by, resolved_at into r from issue_reports where id = rep;
  perform pg_temp.ok('reopening clears who resolved it',
    r.status = 'open' and r.resolved_by is null and r.resolved_at is null,
    format('%s by %s', r.status, r.resolved_by));

  perform pg_temp.login(st);
  insert into issue_reports (user_id, class_slot_id, class_date, kind)
  values (st, slot, current_date + 1, 'wrong_room');
  perform pg_temp.ok('the same class on another date can be reported', true);
  perform pg_temp.logout();
end $$;
