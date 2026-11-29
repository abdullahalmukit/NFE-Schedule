-- A deleted notice's notification leaves the recipients' in-app list;
-- a live notice's stays.
do $$
declare cr uuid; st uuid; keep uuid; gone uuid;
begin
  cr := pg_temp.new_user('dn.cr@example.test');
  st := pg_temp.new_user('dn.student@example.test');
  update profiles set batch_id = pg_temp.id('batch'), section_id = pg_temp.id('sec_a') where id in (cr, st);
  insert into cr_assignments (section_id, semester_id, user_id, source)
  values (pg_temp.id('sec_a'), pg_temp.id('semester'), cr, 'manual');

  perform pg_temp.login(cr);
  insert into notices (title, body, scope, section_id, author_id, author_role)
  values ('Keep', 'stays', 'section', pg_temp.id('sec_a'), cr, 'cr') returning id into keep;
  insert into notices (title, body, scope, section_id, author_id, author_role)
  values ('Gone', 'deleted', 'section', pg_temp.id('sec_a'), cr, 'cr') returning id into gone;
  update notices set deleted_at = now() where id = gone;
  perform pg_temp.logout();

  perform pg_temp.login(st);
  perform pg_temp.ok('a live notice stays in the list',
    exists (select 1 from my_notifications(50) m where m.data->>'id' = keep::text));
  perform pg_temp.ok('a deleted notice leaves the list',
    not exists (select 1 from my_notifications(50) m where m.data->>'id' = gone::text));
  perform pg_temp.logout();
end $$;
