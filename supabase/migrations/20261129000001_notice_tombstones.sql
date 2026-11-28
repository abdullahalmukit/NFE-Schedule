-- Deleted notices leave every phone (NT-1, ADM-NT-1, CR edit / delete).
--
-- A notice is deleted with `deleted_at` and reaches phones as a tombstone
-- through sync_pull, which runs as the caller. "notices read" showed a deleted
-- notice only to its author and notices admins, so every other phone never got
-- the tombstone and kept showing the notice. Active members now read deleted
-- rows too (they had the notice already); apps skip rows with `deleted_at`.
-- Same policy, one condition fewer; nothing is dropped.

alter policy "notices read" on public.notices
  using (public.is_active_member());

-- Notices deleted before this fix: phones synced past them, so they get a new
-- sync_version (touch trigger) and arrive once more, now as tombstones.
-- Nothing else changes; deleted_at keeps its value.
update public.notices set deleted_at = deleted_at where deleted_at is not null;
