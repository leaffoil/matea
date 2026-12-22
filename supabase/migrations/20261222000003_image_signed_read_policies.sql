-- Group C step 1 (#3): allow signed reads while property-images is still public.
--
-- Public (anon) callers may create signed URLs only for objects belonging to an
-- active listing whose agent is active. Owners keep their own-folder SELECT
-- policy from 20261217012800. The bucket stays public in this migration so
-- existing public URLs keep working until signed-URL code is deployed.
--
-- Rollback:
--   drop policy if exists "property_images_storage_public_read" on storage.objects;

drop policy if exists "property_images_storage_public_read" on storage.objects;
create policy "property_images_storage_public_read"
  on storage.objects
  for select
  to anon
  using (
    bucket_id = 'property-images'
    and exists (
      select 1
      from public.properties p
      where p.id::text = (storage.foldername(name))[2]
        and p.agent_id::text = (storage.foldername(name))[1]
        and p.status = 'active'
        and exists (
          select 1
          from public.agents a
          where a.id = p.agent_id
        )
    )
  );
