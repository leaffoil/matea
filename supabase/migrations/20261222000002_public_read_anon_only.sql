-- Group B (#2): public SELECT policies are anon-only.
--
-- The public site uses a separate sessionless client with the anon key, so
-- authenticated accounts (which previously could read all public rows and the
-- full properties table including coordinates) no longer get broad public
-- reads. Authenticated users keep owner-only SELECT policies; non-owners see
-- no properties, images or agents.
--
-- The public views keep security_invoker = true and are verified below.
-- Rollback:
--   drop policy if exists "property_images_owner_select" on public.property_images;
--   drop policy if exists "agents_public_select" on public.agents;
--   create policy "agents_public_select" on public.agents
--     for select to anon, authenticated using (is_active = true);
--   drop policy if exists "properties_public_select" on public.properties;
--   create policy "properties_public_select" on public.properties
--     for select to anon, authenticated using (status = 'active');
--   drop policy if exists "property_images_public_select" on public.property_images;
--   create policy "property_images_public_select" on public.property_images
--     for select to anon, authenticated
--     using (exists (select 1 from public.properties p where p.id = property_images.property_id));

drop policy if exists "agents_public_select" on public.agents;
-- Agents: anon can read agent rows where is_active = true.
create policy "agents_public_select"
  on public.agents
  for select
  to anon
  using (is_active = true);

-- Public reads require an active listing AND an active agent. anon cannot read
-- agents.is_active (column grant omits it), so the exists() subquery references
-- only agent_id and relies on agents RLS (agents_public_select: is_active =
-- true) to filter out inactive agents, matching the storage policy in
-- 20261222000003.
drop policy if exists "properties_public_select" on public.properties;
create policy "properties_public_select"
  on public.properties
  for select
  to anon
  using (
    status = 'active'
    and exists (
      select 1 from public.agents a2 where a2.id = agent_id
    )
  );

drop policy if exists "property_images_public_select" on public.property_images;
create policy "property_images_public_select"
  on public.property_images
  for select
  to anon
  using (
    exists (
      select 1
      from public.properties p
      where p.id = property_images.property_id
    )
  );

-- Authenticated owners still need to read their own images; previously they
-- relied on the public policy plus their properties RLS.
drop policy if exists "property_images_owner_select" on public.property_images;
create policy "property_images_owner_select"
  on public.property_images
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.properties p
      where p.id = property_images.property_id
        and p.agent_id = (select public.current_agent_id())
    )
  );

do $$
begin
  if not exists (
    select 1
    from pg_class
    where oid = 'public.active_properties'::regclass
      and 'security_invoker=true' = any(coalesce(reloptions, array[]::text[]))
  ) then
    raise exception 'active_properties must use security_invoker=true';
  end if;

  if not exists (
    select 1
    from pg_class
    where oid = 'public.agent_contacts'::regclass
      and 'security_invoker=true' = any(coalesce(reloptions, array[]::text[]))
  ) then
    raise exception 'agent_contacts must use security_invoker=true';
  end if;
end;
$$;
