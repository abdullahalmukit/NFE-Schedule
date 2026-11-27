-- FAC-3: a teacher's account reads and edits their own contact details and
-- consultation hours, but not their name, initial, status or email (email links
-- accounts to teachers at sign-up); another teacher's record stays closed; a
-- teacher posts a quick cancel and a late notice to a section they teach.
do $$
declare t1 uuid; t2 uuid; st uuid; f1 uuid; f2 uuid; n int; err text; v jsonb; slot uuid; sec uuid; ts uuid; ver uuid;
begin
  insert into faculty (initial, full_name, email, phone, status)
  values ('ZQA', 'Teacher A', 'fac.a@example.test', '+8801700000001', 'active') returning id into f1;
  insert into faculty (initial, full_name, email, status)
  values ('ZQB', 'Teacher B', 'fac.b@example.test', 'active') returning id into f2;
  t1 := pg_temp.new_user('fac.a@example.test');
  t2 := pg_temp.new_user('fac.b@example.test');
  st := pg_temp.new_user('fac.student@example.test');
  perform pg_temp.ok('sign-up links the teacher by email',
    (select faculty_id = f1 and account_type = 'faculty' from profiles where id = t1));

  perform pg_temp.login(t1);
  select to_jsonb(f) into v from faculty f where id = f1;
  perform pg_temp.ok('a teacher reads their own full record', v ->> 'phone' = '+8801700000001',
    coalesce(v::text, 'no row'));
  select count(*) into n from faculty where id = f2;
  perform pg_temp.ok('a teacher cannot read another teacher''s full record', n = 0, format('rows=%s', n));
  update faculty set phone = '+8801700000009', office_room = 'AB-1 304',
         consultation_hours = 'Sun 10-12', contact_visibility = '{"email": true, "phone": true, "office_room": true}',
         full_name = 'Hacked', initial = 'XX', email = 'someone@example.test'
   where id = f1;
  get diagnostics n = row_count;
  perform pg_temp.ok('a teacher updates their own record', n = 1, format('rows=%s', n));
  update faculty set phone = '+8801700000008' where id = f2;
  get diagnostics n = row_count;
  perform pg_temp.ok('a teacher cannot update another teacher', n = 0, format('rows=%s', n));
  perform pg_temp.logout();

  select to_jsonb(f) into v from faculty f where id = f1;
  perform pg_temp.ok('contacts, room, hours and visibility are saved',
    v ->> 'phone' = '+8801700000009' and v ->> 'office_room' = 'AB-1 304'
    and v ->> 'consultation_hours' = 'Sun 10-12' and (v -> 'contact_visibility' ->> 'phone')::boolean, v::text);
  perform pg_temp.ok('name and initial stay', v ->> 'full_name' = 'Teacher A' and v ->> 'initial' = 'ZQA', v::text);
  perform pg_temp.ok('email stays (it links accounts at sign-up)', v ->> 'email' = 'fac.a@example.test', v ->> 'email');

  -- Quick alert: the teacher of a class in a published version of the active semester.
  sec := pg_temp.id('sec_a');
  insert into time_slots (semester_id, position, start_time, end_time)
  values (pg_temp.id('semester'), 1, '08:30', '10:00') returning id into ts;
  insert into routine_versions (semester_id, label, source, status, effective_from, published_at)
  values (pg_temp.id('semester'), 'F1', 'manual', 'draft', current_date - 1, null) returning id into ver;
  insert into class_slots (version_id, section_id, course_id, section_label, day, time_slot_id, faculty_id)
  values (ver, sec, pg_temp.id('course'), 'A', 0, ts, f1) returning id into slot;
  update routine_versions set status = 'published', published_at = now() where id = ver;
  perform pg_temp.login(t1);
  err := null;
  begin
    insert into class_exceptions (type, class_slot_id, section_id, date, created_by)
    values ('cancelled', slot, sec, current_date + 1, t1);
  exception when others then err := sqlerrm;
  end;
  perform pg_temp.ok('a teacher cancels a class they teach', err is null, coalesce(err, ''));
  err := null;
  begin
    insert into notices (scope, section_id, title, body, author_id, author_role, expires_at)
    values ('section', sec, 'X at 08:20: running 15 min late', 'x', t1, 'faculty', now() + interval '1 day');
  exception when others then err := sqlerrm;
  end;
  perform pg_temp.ok('a teacher posts a late notice to that section', err is null, coalesce(err, ''));
  perform pg_temp.logout();

  perform pg_temp.login(t2);
  err := null;
  begin
    insert into notices (scope, section_id, title, body, author_id, author_role)
    values ('section', sec, 'No', 'x', t2, 'faculty');
  exception when others then err := sqlerrm;
  end;
  perform pg_temp.ok('another teacher cannot post to that section', err like '%row-level security%',
    coalesce(err, 'inserted'));
  perform pg_temp.logout();
end $$;
