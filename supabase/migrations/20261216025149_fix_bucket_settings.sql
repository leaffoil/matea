-- The earlier bucket update did not take effect (the bucket still allowed
-- jpeg/png and 5 MiB). Enforce the intended webp-only / 2 MiB settings and
-- fail loudly if the row is missing or the new values are not stored.
do $$
declare
  n integer;
  v_mimes text[];
  v_limit bigint;
begin
  update storage.buckets
    set allowed_mime_types = array['image/webp'],
        file_size_limit = 2097152
    where id = 'property-images';

  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'expected 1 property-images bucket row updated, got %', n;
  end if;

  select allowed_mime_types, file_size_limit
    into v_mimes, v_limit
    from storage.buckets
    where id = 'property-images';

  if v_mimes is distinct from array['image/webp']
     or v_limit is distinct from 2097152 then
    raise exception 'property-images bucket not fixed: mime=%, size=%',
      v_mimes, v_limit;
  end if;
end;
$$;
