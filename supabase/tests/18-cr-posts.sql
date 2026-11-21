-- CR-5 / NT-1 / AC-2 from the phone: a CR of T263-A posts section notices and exams
-- for A (and the section is notified), not for B and not department-wide; a plain
-- student cannot post; authors cannot pretend to be someone else.
do $$
declare cr uuid; st uuid; err text; ok_n boolean := true; ok_e boolean := true;
begin
  cr := pg_temp.new_user('cp.cr@example.test');
  st := pg_temp.new_user('cp.student@example.test');
  update profiles set batch_id = pg_temp.id('batch'), section_id = pg_temp.id('sec_a') where id in (cr, st);
  insert into cr_assignments (section_id, semester_id, user_id, source)
  values (pg_temp.id('sec_a'), pg_temp.id('semester'), cr, 'manual');

  perform pg_temp.login(cr);
  begin
    insert into notices (title, body, scope, section_id, course_id, author_id, author_role)
    values ('Room for lab', 'Bring lab coats', 'course', pg_temp.id('sec_a'), pg_temp.id('course'), cr, 'cr');
  exception when others then ok_n := false; err := sqlerrm;
  end;
  perform pg_temp.ok('a CR posts a course notice to their section', ok_n, coalesce(err, ''));
  begin
    insert into academic_events (section_id, course_id, kind, title, date, in_class_time, created_by)
    values (pg_temp.id('sec_a'), pg_temp.id('course'), 'quiz', 'Quiz 2', current_date + 3, true, cr);
  exception when others then ok_e := false; err := sqlerrm;
  end;
  perform pg_temp.ok('a CR posts an exam date to their section', ok_e, coalesce(err, ''));

  err := null;
  begin
    insert into notices (title, body, scope, section_id, author_id, author_role)
    values ('Other', 'x', 'section', pg_temp.id('sec_b'), cr, 'cr');
  exception when others then err := sqlerrm;
  end;
  perform pg_temp.ok('a CR cannot post to another section', err like '%row-level security%', coalesce(err, 'inserted'));

  err := null;
  begin
    insert into notices (title, body, scope, author_id, author_role)
    values ('All', 'x', 'department', cr, 'cr');
  exception when others then err := sqlerrm;
  end;
  perform pg_temp.ok('a CR cannot post a department notice', err like '%row-level security%', coalesce(err, 'inserted'));

  err := null;
  begin
    insert into academic_events (section_id, kind, title, date, created_by)
    values (pg_temp.id('sec_a'), 'mid', 'Mid', current_date + 9, st);
  exception when others then err := sqlerrm;
  end;
  perform pg_temp.ok('a CR cannot post in another user''s name', err like '%row-level security%', coalesce(err, 'inserted'));
  perform pg_temp.logout();

  perform pg_temp.ok('the section is notified of the notice and the exam',
    exists (select 1 from notification_events where kind = 'notice' and target->'section_ids' ? pg_temp.id('sec_a')::text)
    and exists (select 1 from notification_events where kind = 'academic_event' and target->'section_ids' ? pg_temp.id('sec_a')::text));

  perform pg_temp.login(st);
  err := null;
  begin
    insert into notices (title, body, scope, section_id, author_id, author_role)
    values ('Me', 'x', 'section', pg_temp.id('sec_a'), st, 'cr');
  exception when others then err := sqlerrm;
  end;
  perform pg_temp.ok('a plain student cannot post a notice', err like '%row-level security%', coalesce(err, 'inserted'));
  perform pg_temp.ok('students read the section''s notice and exam',
    (select count(*) from notices where title = 'Room for lab') = 1
    and (select count(*) from academic_events where title = 'Quiz 2') = 1);
  perform pg_temp.logout();
end $$;
