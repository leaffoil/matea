-- Phase 1 follow-ups: policy performance wrapping, tighter agent updates, and
-- the rent/price_period consistency check.

-- 1. Wrap current_agent_id() (and the storage path functions) in scalar
--    subqueries so they are evaluated once per statement instead of per row.
--    Same policy names and logic otherwise.

drop policy "properties_owner_select" on public.properties;
create policy "properties_owner_select"
  on public.properties
  for select
  to authenticated
  using (agent_id = (select public.current_agent_id()));

drop policy "properties_owner_insert" on public.properties;
create policy "properties_owner_insert"
  on public.properties
  for insert
  to authenticated
  with check (agent_id = (select public.current_agent_id()));

drop policy "properties_owner_update" on public.properties;
create policy "properties_owner_update"
  on public.properties
  for update
  to authenticated
  using (agent_id = (select public.current_agent_id()))
  with check (agent_id = (select public.current_agent_id()));

drop policy "properties_owner_delete" on public.properties;
create policy "properties_owner_delete"
  on public.properties
  for delete
  to authenticated
  using (
    agent_id = (select public.current_agent_id())
    and status = 'draft'
  );

drop policy "property_images_owner_insert" on public.property_images;
create policy "property_images_owner_insert"
  on public.property_images
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.properties p
      where p.id = property_images.property_id
        and p.agent_id = (select public.current_agent_id())
    )
  );

drop policy "property_images_owner_update" on public.property_images;
create policy "property_images_owner_update"
  on public.property_images
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.properties p
      where p.id = property_images.property_id
        and p.agent_id = (select public.current_agent_id())
    )
  )
  with check (
    exists (
      select 1
      from public.properties p
      where p.id = property_images.property_id
        and p.agent_id = (select public.current_agent_id())
    )
  );

drop policy "property_images_owner_delete" on public.property_images;
create policy "property_images_owner_delete"
  on public.property_images
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.properties p
      where p.id = property_images.property_id
        and p.agent_id = (select public.current_agent_id())
    )
  );

drop policy "inquiries_owner_select" on public.inquiries;
create policy "inquiries_owner_select"
  on public.inquiries
  for select
  to authenticated
  using (agent_id = (select public.current_agent_id()));

drop policy "inquiries_owner_update" on public.inquiries;
create policy "inquiries_owner_update"
  on public.inquiries
  for update
  to authenticated
  using (agent_id = (select public.current_agent_id()))
  with check (agent_id = (select public.current_agent_id()));

drop policy "property_images_storage_insert" on storage.objects;
create policy "property_images_storage_insert"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'property-images'
    and (select (storage.foldername(name))[1])
      = (select public.current_agent_id())::text
  );

drop policy "property_images_storage_update" on storage.objects;
create policy "property_images_storage_update"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'property-images'
    and (select (storage.foldername(name))[1])
      = (select public.current_agent_id())::text
  )
  with check (
    bucket_id = 'property-images'
    and (select (storage.foldername(name))[1])
      = (select public.current_agent_id())::text
  );

drop policy "property_images_storage_delete" on storage.objects;
create policy "property_images_storage_delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'property-images'
    and (select (storage.foldername(name))[1])
      = (select public.current_agent_id())::text
  );

-- 2. Agents may edit only profile fields, not id/user_id/slug/is_active/
--    created_at.
revoke update on public.agents from authenticated;
grant update (
  full_name, bio, photo_path, email, phone, whatsapp, facebook_url,
  prc_license_no
) on public.agents to authenticated;

-- 3. Rent listings must have a price period; sale listings must not.
alter table public.properties
  add constraint properties_listing_price_period_check
  check ((listing_type = 'rent') = (price_period is not null));
