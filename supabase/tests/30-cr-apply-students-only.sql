-- Only students apply for CR access: a teacher's request is refused, through
-- the function and through a direct insert; a student's still goes in.
do $$
declare t uuid; st uuid; h text; ok boolean;
begin
  insert into faculty (initial, full_name, email) values ('CRT', 'Teacher CR', 'cr.teacher@example.test');
  t := pg_temp.new_user('cr.teacher@example.test');
  st := pg_temp.new_user('cr.student@example.test');
  update profiles set batch_id = pg_temp.id('batch'), section_id = pg_temp.id('sec_a') where id = st;
  update feature_flags set enabled = true where key = 'cr_apply';
  update app_settings set value = value || '{"applications_open": true, "allow_any_section": true, "require_message": false}'
   where key = 'cr.policy';

  perform pg_temp.ok('the teacher account is faculty',
    (select account_type from profiles where id = t) = 'faculty');

  perform pg_temp.login(t);
  h := null;
  begin
    perform public.apply_for_cr(pg_temp.id('sec_a'), null, '01700000000', 'cr.teacher@example.test');
  exception when others then get stacked diagnostics h = pg_exception_hint;
  end;
  ok := true;
  begin
    insert into cr_requests (user_id, section_id, semester_id, phone, email)
    values (t, pg_temp.id('sec_a'), pg_temp.id('semester'), '01700000000', 'cr.teacher@example.test');
  exception when others then ok := false;
  end;
  perform pg_temp.logout();
  perform pg_temp.ok('a teacher cannot apply', h = 'student', coalesce(h, 'applied'));
  perform pg_temp.ok('a teacher cannot insert a request directly', not ok);

  perform pg_temp.login(st);
  h := null;
  begin
    perform public.apply_for_cr(pg_temp.id('sec_a'), null, '01700000000', 'cr.student@example.test');
  exception when others then get stacked diagnostics h = pg_exception_hint;
  end;
  perform pg_temp.logout();
  perform pg_temp.ok('a student still can apply', h is null, coalesce(h, ''));
end $$;
