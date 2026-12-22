-- Group C step 2 (#3): flip property-images private.
--
-- Apply only after the signed-URL code from Group C is deployed and verified.
-- Bucket is verified private after the update.
--
-- Rollback:
--   update storage.buckets set public = true where id = 'property-images';

do $$
declare
  v_rows integer;
  v_public boolean;
begin
  update storage.buckets
    set public = false
    where id = 'property-images';

  get diagnostics v_rows = row_count;
  if v_rows <> 1 then
    raise exception 'expected 1 property-images bucket row updated, got %', v_rows;
  end if;

  select public into v_public
  from storage.buckets
  where id = 'property-images';

  if v_public is distinct from false then
    raise exception 'property-images bucket is still public';
  end if;
end;
$$;
