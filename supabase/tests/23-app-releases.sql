-- A-15 / ADM-REL-1, UPD-2: a releases-area admin adds a release, changes its minimum
-- and removes it (deleted_at); an admin of another area and a student cannot write;
-- guests and students read releases and get them from sync_pull; only the
-- releases area may upload to the app-releases bucket.
do $$
declare adm uuid; other uuid; st uuid; err text; n int; rel uuid; r jsonb;
begin
  adm := pg_temp.new_user('rel.admin@example.test');
  other := pg_temp.new_user('rel.rooms@example.test');
  st := pg_temp.new_user('rel.student@example.test');
  insert into admin_permissions (user_id, areas) values (adm, '{releases}'), (other, '{rooms}');

  perform pg_temp.login(adm);
  insert into app_releases (platform, channel, version_name, version_code, min_supported_code,
                            download_path, notes, notes_bn)
  values ('android', 'preview', '9.9.0', 999001, 1, 'android/test-9.9.0.apk', 'Test', 'পরীক্ষা')
  returning id into rel;
  perform pg_temp.ok('a releases admin adds a release', rel is not null);
  update app_releases set min_supported_code = 999001 where id = rel;
  get diagnostics n = row_count;
  perform pg_temp.ok('a releases admin raises the minimum', n = 1, format('rows=%s', n));
  err := null;
  begin
    insert into app_releases (platform, channel, version_name, version_code, min_supported_code)
    values ('android', 'preview', '9.9.0', 999001, 1);
  exception when unique_violation then err := 'duplicate';
  end;
  perform pg_temp.ok('the same platform, channel and code cannot be added twice', err = 'duplicate',
    coalesce(err, 'inserted'));
  err := null;
  begin
    insert into storage.objects (bucket_id, name) values ('app-releases', 'android/test-upload.apk');
  exception when others then err := sqlerrm;
  end;
  perform pg_temp.ok('a releases admin may upload to app-releases', err is null, coalesce(err, ''));
  perform pg_temp.logout();

  perform pg_temp.login(other);
  err := null;
  begin
    insert into app_releases (platform, channel, version_name, version_code, min_supported_code)
    values ('android', 'preview', '9.9.1', 999002, 1);
  exception when others then err := sqlerrm;
  end;
  perform pg_temp.ok('an admin of another area cannot add a release',
    err like '%row-level security%', coalesce(err, 'inserted'));
  update app_releases set min_supported_code = 1 where id = rel;
  get diagnostics n = row_count;
  perform pg_temp.ok('an admin of another area cannot change the minimum', n = 0, format('rows=%s', n));
  err := null;
  begin
    insert into storage.objects (bucket_id, name) values ('app-releases', 'android/other.apk');
  exception when others then err := sqlerrm;
  end;
  perform pg_temp.ok('an admin of another area cannot upload to app-releases',
    err like '%row-level security%', coalesce(err, 'inserted'));
  perform pg_temp.logout();

  perform pg_temp.login(st);
  select count(*) into n from app_releases where id = rel;
  perform pg_temp.ok('students read releases', n = 1, format('visible=%s', n));
  err := null;
  begin
    insert into app_releases (platform, channel, version_name, version_code, min_supported_code)
    values ('android', 'preview', '9.9.2', 999003, 1);
  exception when others then err := sqlerrm;
  end;
  perform pg_temp.ok('students cannot add a release', err like '%row-level security%',
    coalesce(err, 'inserted'));
  perform pg_temp.logout();

  perform pg_temp.guest();
  r := public.sync_pull(0);
  perform pg_temp.ok('guests get the release from sync_pull',
    exists (select 1 from jsonb_array_elements(r -> 'app_releases') x where x ->> 'id' = rel::text));
  perform pg_temp.logout();

  perform pg_temp.login(adm);
  update app_releases set deleted_at = now() where id = rel and deleted_at is null;
  get diagnostics n = row_count;
  perform pg_temp.ok('a releases admin removes a release (deleted_at)', n = 1, format('rows=%s', n));
  perform pg_temp.logout();

  perform pg_temp.guest();
  r := public.sync_pull(0);
  perform pg_temp.ok('the removed release reaches phones as a tombstone',
    exists (select 1 from jsonb_array_elements(r -> 'app_releases') x
             where x ->> 'id' = rel::text and x ->> 'deleted_at' is not null));
  perform pg_temp.logout();
end $$;
