-- FAC-3: a teacher edits their own contact details and consultation hours.
-- The "faculty self update" policy alone did not work: an update has to read
-- the row first, and teachers had no read policy on the base table. They now
-- read their own record (all contact fields, including hidden ones).
create policy "faculty self read" on public.faculty for select to authenticated
  using (id = public.my_faculty_id());

-- Teachers may only change contact fields of their own record. Email stays with
-- the faculty area: sign-up links an account to the teacher by this email.
-- The photo is uploaded by the faculty area too.
create or replace function public.guard_faculty_self_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not has_admin_area('faculty') then
    new.initial := old.initial; new.department_id := old.department_id; new.full_name := old.full_name;
    new.designation := old.designation; new.status := old.status; new.is_guest := old.is_guest;
    new.joined_on := old.joined_on; new.left_on := old.left_on;
    new.email := old.email; new.photo_path := old.photo_path; new.deleted_at := old.deleted_at;
  end if;
  return new;
end $$;
