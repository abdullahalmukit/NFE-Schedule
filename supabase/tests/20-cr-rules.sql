-- CR-1…CR-6, AC-3: apply_for_cr honours the feature flag and cr.policy (open, own section
-- only, message required), needs a phone and an email, refuses a duplicate or an existing
-- CR; a student withdraws their own request; the CR's phone, email and photo show to every
-- signed-in member (CR list profile); a revoked CR reaches phones as a deleted row;
-- expire_with_semester = false keeps CRs.
do $$
declare
  adm uuid; a1 uuid; a2 uuid; b1 uuid; req uuid; req2 uuid; h text; ok boolean;
  old_sem uuid; asg uuid; n int;
begin
  adm := pg_temp.new_user('cm.admin@example.test');
  a1 := pg_temp.new_user('cm.a1@example.test');
  a2 := pg_temp.new_user('cm.a2@example.test');
  b1 := pg_temp.new_user('cm.b1@example.test');
  insert into admin_permissions (user_id, areas) values (adm, '{cr}');
  update profiles set batch_id = pg_temp.id('batch'), section_id = pg_temp.id('sec_a') where id in (a1, a2);
  update profiles set batch_id = pg_temp.id('batch'), section_id = pg_temp.id('sec_b') where id = b1;

  -- switches
  update feature_flags set enabled = false where key = 'cr_apply';
  perform pg_temp.login(a1);
  h := null;
  begin perform public.apply_for_cr(pg_temp.id('sec_a')); exception when others then get stacked diagnostics h = pg_exception_hint; end;
  perform pg_temp.logout();
  perform pg_temp.ok('feature switched off: applications refused', h = 'closed', coalesce(h, 'applied'));
  update feature_flags set enabled = true where key = 'cr_apply';

  update app_settings set value = value || '{"applications_open": false}' where key = 'cr.policy';
  perform pg_temp.login(a1);
  h := null;
  begin perform public.apply_for_cr(pg_temp.id('sec_a')); exception when others then get stacked diagnostics h = pg_exception_hint; end;
  perform pg_temp.logout();
  perform pg_temp.ok('applications closed in settings: refused', h = 'closed', coalesce(h, 'applied'));

  update app_settings set value = value || '{"applications_open": true, "allow_any_section": false, "require_message": true}'
   where key = 'cr.policy';
  perform pg_temp.login(a1);
  h := null;
  begin perform public.apply_for_cr(pg_temp.id('sec_b'), 'Help'); exception when others then get stacked diagnostics h = pg_exception_hint; end;
  perform pg_temp.ok('own section only: another section refused', h = 'ownSection', coalesce(h, 'applied'));
  h := null;
  begin perform public.apply_for_cr(pg_temp.id('sec_a'), '  '); exception when others then get stacked diagnostics h = pg_exception_hint; end;
  perform pg_temp.ok('message required: empty message refused', h = 'message', coalesce(h, 'applied'));
  h := null;
  begin perform public.apply_for_cr(pg_temp.id('sec_a'), 'I will help', '', 'a1@example.test'); exception when others then get stacked diagnostics h = pg_exception_hint; end;
  perform pg_temp.ok('a phone number is required', h = 'phone', coalesce(h, 'applied'));
  h := null;
  begin perform public.apply_for_cr(pg_temp.id('sec_a'), 'I will help', '01711000000', 'not-an-email'); exception when others then get stacked diagnostics h = pg_exception_hint; end;
  perform pg_temp.ok('a valid email is required', h = 'email', coalesce(h, 'applied'));
  req := public.apply_for_cr(pg_temp.id('sec_a'), 'I will help', ' 01711000000 ', ' A1.Contact@Example.test ');
  h := null;
  begin perform public.apply_for_cr(pg_temp.id('sec_a'), 'Again', '01711000000', 'a1@example.test'); exception when others then get stacked diagnostics h = pg_exception_hint; end;
  perform pg_temp.ok('a second pending request for the same section is refused', h = 'pending', coalesce(h, 'applied'));
  perform pg_temp.logout();
  perform pg_temp.ok('the request keeps the trimmed phone and the lower-case email',
    (select phone = '01711000000' and email = 'a1.contact@example.test' and message = 'I will help'
       from cr_requests where id = req));

  -- withdraw
  update app_settings set value = value || '{"allow_any_section": true, "require_message": false}' where key = 'cr.policy';
  perform pg_temp.login(a2);
  req2 := public.apply_for_cr(pg_temp.id('sec_a'), null, '01722000000', 'a2@example.test');
  ok := false;
  begin
    update cr_requests set status = 'approved' where id = req2;
  exception when others then ok := sqlerrm like '%row-level security%';
  end;
  update cr_requests set status = 'withdrawn' where id = req2;
  get diagnostics n = row_count;
  perform pg_temp.logout();
  perform pg_temp.ok('a student withdraws their own request but cannot approve it', ok and n = 1, format('withdrawn=%s', n));

  -- approval, phone visibility
  perform pg_temp.login(adm);
  perform public.review_cr_request(req, true, 'Welcome');
  perform pg_temp.logout();
  perform pg_temp.login(a1);
  h := null;
  begin perform public.apply_for_cr(pg_temp.id('sec_a'), null, '01711000000', 'a1@example.test'); exception when others then get stacked diagnostics h = pg_exception_hint; end;
  perform pg_temp.logout();
  perform pg_temp.ok('a CR cannot apply again for their section', h = 'already', coalesce(h, 'applied'));

  perform pg_temp.login(a2);
  perform pg_temp.ok('a member of the section sees the CR''s phone',
    (select phone from section_crs where user_id = a1 and section_id = pg_temp.id('sec_a')) = '01711000000');
  perform pg_temp.logout();
  update profiles set avatar_url = 'https://example.test/a1.png' where id = a1;
  perform pg_temp.login(b1);
  perform pg_temp.ok('a student of another section sees the CR''s name, phone, email and photo (CR list)',
    (select phone = '01711000000' and email = 'a1.contact@example.test' and full_name is not null
            and avatar_url = 'https://example.test/a1.png'
       from section_crs where user_id = a1 and section_id = pg_temp.id('sec_a')));
  perform pg_temp.logout();
  perform pg_temp.login(adm);
  perform pg_temp.ok('a CR admin sees the phone',
    (select phone from section_crs where user_id = a1 and section_id = pg_temp.id('sec_a')) = '01711000000');

  -- revoke reaches phones as a deleted row
  select id into asg from cr_assignments where user_id = a1 and section_id = pg_temp.id('sec_a');
  perform public.revoke_cr(asg);
  perform pg_temp.logout();
  perform pg_temp.login(a2);
  perform pg_temp.ok('a revoked CR stays in section_crs as a deleted row',
    (select deleted_at is not null from section_crs where user_id = a1 and section_id = pg_temp.id('sec_a')));
  perform pg_temp.logout();

  -- terms and semesters
  insert into semesters (name, is_active) values ('TEST past semester', false) returning id into old_sem;
  insert into cr_assignments (section_id, semester_id, user_id, source)
  values (pg_temp.id('sec_b'), old_sem, b1, 'manual');
  perform pg_temp.login(b1);
  ok := public.is_cr_of(pg_temp.id('sec_b'));
  perform pg_temp.logout();
  perform pg_temp.ok('CR terms end with the semester by default', not ok);
  update app_settings set value = value || '{"expire_with_semester": false}' where key = 'cr.policy';
  perform pg_temp.login(b1);
  ok := public.is_cr_of(pg_temp.id('sec_b'));
  perform pg_temp.logout();
  perform pg_temp.ok('with expire_with_semester off, last semester''s CR keeps the role', ok);
end $$;
