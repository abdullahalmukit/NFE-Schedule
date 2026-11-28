-- CR edit / delete from the phone: a CR edits and deletes (deleted_at) their own
-- notice and their section's exam; another student of the section cannot; editing
-- does not notify the section again; the section receives the deletion.
do $$
declare cr uuid; st uuid; n int; nid uuid; eid uuid; before_n int;
begin
  cr := pg_temp.new_user('ce.cr@example.test');
  st := pg_temp.new_user('ce.student@example.test');
  update profiles set batch_id = pg_temp.id('batch'), section_id = pg_temp.id('sec_a') where id in (cr, st);
  insert into cr_assignments (section_id, semester_id, user_id, source)
  values (pg_temp.id('sec_a'), pg_temp.id('semester'), cr, 'manual');

  perform pg_temp.login(cr);
  insert into notices (title, body, scope, section_id, author_id, author_role)
  values ('Quiz', 'Bring calculators', 'section', pg_temp.id('sec_a'), cr, 'cr') returning id into nid;
  insert into academic_events (section_id, kind, title, date, in_class_time, created_by)
  values (pg_temp.id('sec_a'), 'quiz', 'Quiz 1', current_date + 2, true, cr) returning id into eid;
  perform pg_temp.logout();
  select count(*) into before_n from notification_events where data ->> 'id' in (nid::text, eid::text);

  perform pg_temp.login(st);
  update notices set title = 'Hacked' where id = nid;
  get diagnostics n = row_count;
  perform pg_temp.ok('a student cannot edit the CR''s notice', n = 0, format('rows=%s', n));
  update academic_events set deleted_at = now() where id = eid;
  get diagnostics n = row_count;
  perform pg_temp.ok('a student cannot delete the section''s exam', n = 0, format('rows=%s', n));
  perform pg_temp.logout();

  perform pg_temp.login(cr);
  update notices set title = 'Quiz moved', body = 'Bring pens' where id = nid;
  get diagnostics n = row_count;
  perform pg_temp.ok('a CR edits their notice', n = 1, format('rows=%s', n));
  update academic_events set title = 'Quiz 1 (room 301)', date = current_date + 3 where id = eid;
  get diagnostics n = row_count;
  perform pg_temp.ok('a CR edits their section''s exam', n = 1, format('rows=%s', n));
  update notices set deleted_at = now() where id = nid and deleted_at is null;
  get diagnostics n = row_count;
  perform pg_temp.ok('a CR deletes their notice', n = 1, format('rows=%s', n));
  update academic_events set deleted_at = now() where id = eid and deleted_at is null;
  get diagnostics n = row_count;
  perform pg_temp.ok('a CR deletes their section''s exam', n = 1, format('rows=%s', n));
  perform pg_temp.logout();
  perform pg_temp.ok('editing does not notify the section again',
    (select count(*) from notification_events where data ->> 'id' in (nid::text, eid::text)) = before_n);

  perform pg_temp.login(st);
  perform pg_temp.ok('the section gets the deleted notice and exam as tombstones',
    exists (select 1 from notices where id = nid and deleted_at is not null)
    and exists (select 1 from academic_events where id = eid and deleted_at is not null));
  perform pg_temp.logout();
end $$;
