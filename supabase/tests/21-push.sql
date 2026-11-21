-- NT-2 / NT-3: devices register push tokens (a token moves to the account that
-- signs in on that phone), recipients get their devices with their language,
-- the author is not sent their own post, guests get department-wide events, a
-- claimed event is not claimed twice, and the in-app list marks reads.
do $$
declare cr uuid; st uuid; st_b uuid; err text; n int; ev uuid; dept uuid; loc text;
begin
  cr := pg_temp.new_user('pu.cr@example.test');
  st := pg_temp.new_user('pu.student@example.test');
  st_b := pg_temp.new_user('pu.other@example.test');
  update profiles set batch_id = pg_temp.id('batch'), section_id = pg_temp.id('sec_a') where id in (cr, st);
  update profiles set locale = 'bn' where id = st;
  update profiles set batch_id = pg_temp.id('batch'), section_id = pg_temp.id('sec_b') where id = st_b;
  insert into cr_assignments (section_id, semester_id, user_id, source)
  values (pg_temp.id('sec_a'), pg_temp.id('semester'), cr, 'manual');

  -- Tokens: own device, then the same phone signs in as someone else.
  perform pg_temp.login(st_b);
  perform register_push_token('ExponentPushToken[pu-shared]', 'expo', 'android', '0.1.0');
  perform pg_temp.logout();
  perform pg_temp.login(st);
  perform register_push_token('ExponentPushToken[pu-shared]', 'expo', 'android', '0.1.0');
  perform register_push_token('ExponentPushToken[pu-st-2]', 'expo', 'android', '0.1.0');
  perform pg_temp.logout();
  perform pg_temp.ok('a token moves to the account now signed in on the phone',
    (select user_id from push_tokens where token = 'ExponentPushToken[pu-shared]') = st);
  perform pg_temp.login(cr);
  perform register_push_token('ExponentPushToken[pu-cr]', 'expo', 'android', null);
  err := null;
  begin
    perform register_push_token('x', 'sms', null, null);
  exception when others then err := sqlerrm;
  end;
  perform pg_temp.ok('an unknown token kind is refused', err like '%Unknown token kind%', coalesce(err, 'saved'));
  perform pg_temp.logout();
  perform pg_temp.guest();
  perform register_push_token('ExponentPushToken[pu-guest]', 'expo', 'android', null);
  perform pg_temp.logout();
  perform pg_temp.ok('a guest device is saved without a user',
    exists (select 1 from push_tokens where token = 'ExponentPushToken[pu-guest]' and user_id is null));

  -- A CR posts a section notice: the event carries data for the templates.
  perform pg_temp.login(cr);
  insert into notices (title, body, scope, section_id, author_id, author_role)
  values ('Lab moved', 'Lab is in 304 today', 'section', pg_temp.id('sec_a'), cr, 'cr');
  perform pg_temp.logout();
  select id into ev from notification_events where kind = 'notice' and title = 'Lab moved';

  select count(*) into n from event_push_targets(ev);
  perform pg_temp.ok('section A devices get the notice, not the author or section B',
    n = 2 and not exists (select 1 from event_push_targets(ev) t where t.token = 'ExponentPushToken[pu-cr]'),
    format('targets=%s', n));
  select t.locale into loc from event_push_targets(ev) t where t.token = 'ExponentPushToken[pu-st-2]';
  perform pg_temp.ok('each device comes with its reader''s language', loc = 'bn', coalesce(loc, 'none'));
  perform pg_temp.ok('a guest device does not get a section notice',
    not exists (select 1 from event_push_targets(ev) t where t.token = 'ExponentPushToken[pu-guest]'));

  insert into notification_events (kind, title, body, target)
  values ('notice', 'Holiday', 'Closed', '{"all": true}') returning id into dept;
  perform pg_temp.ok('a guest device gets a department-wide event',
    exists (select 1 from event_push_targets(dept) t where t.token = 'ExponentPushToken[pu-guest]'));

  -- Claiming: once taken, not taken again within 5 minutes.
  select count(*) into n from claim_notification_events(ev, 20);
  perform pg_temp.ok('the trigger call takes the event', n = 1, format('claimed=%s', n));
  select count(*) into n from claim_notification_events(ev, 20);
  perform pg_temp.ok('a second call does not take it again', n = 0, format('claimed=%s', n));

  -- Class exception data for the templates.
  perform pg_temp.login(cr);
  insert into class_exceptions (section_id, date, type, course_id, new_start, note, created_by)
  values (pg_temp.id('sec_a'), current_date + 1, 'makeup', pg_temp.id('course'), '13:10', 'Extra class', cr);
  perform pg_temp.logout();
  perform pg_temp.ok('a class change event carries type, course, time and note',
    exists (select 1 from notification_events where kind = 'class_exception'
             and data ->> 'type' = 'makeup' and data ? 'course' and data ->> 'time' = '13:10'
             and data ->> 'note' = 'Extra class'));

  -- In-app list and read state.
  perform pg_temp.login(st);
  select count(*) into n from my_notifications(50) m where m.id = ev and not m.read;
  perform pg_temp.ok('the student sees the notice unread', n = 1, format('rows=%s', n));
  perform mark_notifications_read(array[ev, dept]);
  select count(*) into n from my_notifications(50) m where m.id = ev and m.read;
  perform pg_temp.ok('marking read shows it read', n = 1, format('rows=%s', n));
  perform pg_temp.logout();
  perform pg_temp.login(st_b);
  perform mark_notifications_read(array[ev]);
  perform pg_temp.logout();
  perform pg_temp.ok('a non-recipient cannot mark someone else''s event',
    not exists (select 1 from notification_reads where user_id = st_b and event_id = ev));

  -- Sign-out removes the token; someone else's token is not removed.
  perform pg_temp.login(st_b);
  perform unregister_push_token('ExponentPushToken[pu-st-2]');
  perform pg_temp.logout();
  perform pg_temp.login(st);
  perform unregister_push_token('ExponentPushToken[pu-shared]');
  perform pg_temp.logout();
  perform pg_temp.ok('sign-out removes only the caller''s own token',
    exists (select 1 from push_tokens where token = 'ExponentPushToken[pu-st-2]')
    and not exists (select 1 from push_tokens where token = 'ExponentPushToken[pu-shared]'));

  -- Only the service role may claim or list devices.
  perform pg_temp.login(st);
  err := null;
  begin
    perform event_push_targets(ev);
  exception when others then err := sqlerrm;
  end;
  perform pg_temp.ok('a student cannot list push devices', err like '%permission denied%', coalesce(err, 'allowed'));
  perform pg_temp.logout();
  perform pg_temp.ok('the push trigger function is not callable by anon or signed-in users',
    not has_function_privilege('anon', 'public.dispatch_notification_event()', 'execute')
    and not has_function_privilege('authenticated', 'public.dispatch_notification_event()', 'execute'));
end $$;
