-- brief_gaps_fixes: add check constraints on agents and storage policy
-- Step 1: verify agent data satisfies checks (run separately with select slug, email, phone from public.agents;)

-- Step 2a: add check constraints on agents table
alter table public.agents
  add constraint agents_phone_format_check check (phone is null or phone ~ '^\+?[0-9 ()-]{7,20}$'),
  add constraint agents_email_format_check check (email is null or email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$');

-- Step 2b: drop and recreate property_images_storage_insert policy
drop policy if exists "property_images_storage_insert" on storage.objects;
create policy "property_images_storage_insert"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'property-images'
    and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$'
    and (storage.foldername(name))[1] = (select public.current_agent_id())::text
    and exists (
      select 1 from public.properties p
      where p.id::text = (storage.foldername(name))[2]
        and p.agent_id = (select public.current_agent_id())
    )
  );

-- Step 2c: drop the update policy (replaced by delete + re-upload)
drop policy if exists "property_images_storage_update" on storage.objects;