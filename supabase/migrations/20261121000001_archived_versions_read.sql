-- Students' phones read archived routine versions of the active semester (RT-7, RT-8).
--
-- "What changed" (N-16) and the "Changed" badge compare the version in effect
-- with the one before it. Until now only published versions and their classes
-- were readable, so a phone that installed after a publish never had the
-- previous version, and no phone learned that a version was archived (the
-- status change was hidden by RLS, so sync_pull never sent it).
--
-- Additive only: two new SELECT policies (policies are OR-ed with the existing
-- ones). Drafts stay admin-only, guests see only published versions, and older
-- semesters stay out so a new phone does not download every past routine.
-- Archived classes are history: guard_class_slot_edit keeps them unchanged.

create policy "versions read archived" on public.routine_versions for select to authenticated
  using (status = 'archived'
         and semester_id = public.active_semester_id()
         and public.is_active_member());

create policy "slots read archived" on public.class_slots for select to authenticated
  using (public.is_active_member()
         and exists (select 1 from public.routine_versions v
                      where v.id = version_id
                        and v.status = 'archived'
                        and v.semester_id = public.active_semester_id()));
