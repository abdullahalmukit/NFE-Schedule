-- Faculty phone shown to students by default (ADM-MD-5).
--
-- New teachers (import and manual add) started with the phone hidden, so the
-- admin had to tick "phone" for every teacher after an import. New rows now
-- show email, phone and office room; the admin can still hide any of them per
-- teacher. Existing teachers keep their current choice (no data changes).

alter table public.faculty
  alter column contact_visibility set default '{"email": true, "phone": true, "office_room": true}';
