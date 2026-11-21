-- A-11 (ADM-NT-1): notices admins delete any notice.
--
-- Delete is `deleted_at` (synced rows are never hard-deleted). Postgres checks
-- the updated row against the SELECT policy as well, and "notices read" showed a
-- deleted notice only to its author, so an admin could not delete a CR's or
-- teacher's notice. Notices admins now also see deleted notices (phones skip
-- them; they arrive as tombstones through sync_pull, as for authors).
-- Same policy, one more condition; nothing is dropped.

alter policy "notices read" on public.notices
  using (public.is_active_member()
         and (deleted_at is null or author_id = auth.uid() or public.has_admin_area('notices')));
