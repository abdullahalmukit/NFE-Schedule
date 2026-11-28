-- A-11 / ADM-NT-1: a notices-area admin posts department and batch notices, pins and
-- deletes (deleted_at) any notice, including a CR's; an admin of another area cannot;
-- a deleted notice disappears for students.
do $$
declare adm uuid; other uuid; cr uuid; st uuid; err text; n int; cr_notice uuid; dept uuid;
begin
  adm := pg_temp.new_user('an.notices@example.test');
  other := pg_temp.new_user('an.rooms@example.test');
  cr := pg_temp.new_user('an.cr@example.test');
  st := pg_temp.new_user('an.student@example.test');
  insert into admin_permissions (user_id, areas) values (adm, '{notices}'), (other, '{rooms}');
  update profiles set batch_id = pg_temp.id('batch'), section_id = pg_temp.id('sec_a') where id in (cr, st);
  insert into cr_assignments (section_id, semester_id, user_id, source)
  values (pg_temp.id('sec_a'), pg_temp.id('semester'), cr, 'manual');

  perform pg_temp.login(cr);
  insert into notices (title, body, scope, section_id, author_id, author_role)
  values ('CR note', 'x', 'section', pg_temp.id('sec_a'), cr, 'cr') returning id into cr_notice;
  perform pg_temp.logout();

  perform pg_temp.login(adm);
  insert into notices (title, body, scope, author_id, author_role, pinned, expires_at)
  values ('Holiday', 'Closed Sunday', 'department', adm, 'admin', true, now() + interval '3 days')
  returning id into dept;
  insert into notices (title, body, scope, batch_id, author_id, author_role)
  values ('Batch meeting', 'Room 101', 'batch', pg_temp.id('batch'), adm, 'admin');
  update notices set pinned = true where id = cr_notice;
  get diagnostics n = row_count;
  perform pg_temp.ok('a notices admin posts department and batch notices and pins a CR notice', n = 1);
  update notices set deleted_at = now() where id = cr_notice and deleted_at is null;
  get diagnostics n = row_count;
  perform pg_temp.ok('a notices admin deletes a CR''s notice (counted, not read back)', n = 1, format('rows=%s', n));
  perform pg_temp.logout();

  perform pg_temp.ok('the department notice reaches everyone',
    exists (select 1 from notification_events where kind = 'notice' and data ->> 'id' = dept::text
             and target = '{"all": true}'::jsonb));

  perform pg_temp.login(other);
  err := null;
  begin
    insert into notices (title, body, scope, author_id, author_role)
    values ('No', 'x', 'department', other, 'admin');
  exception when others then err := sqlerrm;
  end;
  perform pg_temp.ok('an admin of another area cannot post a department notice',
    err like '%row-level security%', coalesce(err, 'inserted'));
  update notices set pinned = false where id = dept;
  get diagnostics n = row_count;
  perform pg_temp.ok('an admin of another area cannot unpin', n = 0, format('rows=%s', n));
  perform pg_temp.logout();

  perform pg_temp.login(st);
  select count(*) into n from notices where id in (cr_notice, dept) and deleted_at is null;
  perform pg_temp.ok('students see the department notice but not the deleted one', n = 1, format('visible=%s', n));
  perform pg_temp.ok('students get the deleted notice as a tombstone, so phones remove it',
    exists (select 1 from notices where id = cr_notice and deleted_at is not null));
  select count(*) into n from notices where title = 'Batch meeting';
  perform pg_temp.ok('students read the batch notice', n = 1, format('visible=%s', n));
  perform pg_temp.logout();
end $$;
