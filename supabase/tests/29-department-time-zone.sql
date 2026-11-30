-- The functions that use today's date run on the department's clock.
do $$
declare f text;
begin
  foreach f in array array['publish_routine_version', 'archive_superseded_versions',
                           'copy_version_to_draft', 'create_empty_draft',
                           'admin_dashboard', 'daily_maintenance'] loop
    perform pg_temp.ok(f || ' runs in Dhaka time',
      exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
               where n.nspname = 'public' and p.proname = f
                 and 'TimeZone=Asia/Dhaka' = any (p.proconfig)));
    perform pg_temp.ok(f || ' keeps its search_path',
      exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
               where n.nspname = 'public' and p.proname = f
                 and 'search_path=public' = any (p.proconfig)));
  end loop;
end $$;
