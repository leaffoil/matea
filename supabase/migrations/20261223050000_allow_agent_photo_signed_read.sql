-- Allow anon signed reads for active agent profile photos.
--
-- agents_public_select (to anon, using is_active = true) filters the subquery
-- to active agents; anon is not granted SELECT on agents.is_active directly.
--
-- Rollback:
--   drop policy if exists "agent_photo_storage_public_read" on storage.objects;

drop policy if exists "agent_photo_storage_public_read" on storage.objects;
create policy "agent_photo_storage_public_read"
  on storage.objects
  for select
  to anon
  using (
    bucket_id = 'property-images'
    and exists (
      select 1
      from public.agents a
      where a.photo_path = storage.objects.name
    )
  );
