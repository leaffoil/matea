-- Allow the owning active agent to delete draft or archived listings.
--
-- Rollback:
--   drop policy if exists "properties_owner_delete" on public.properties;
--   create policy "properties_owner_delete"
--     on public.properties
--     for delete
--     to authenticated
--     using (
--       agent_id = (select public.current_agent_id())
--       and status = 'draft'
--     );

drop policy if exists "properties_owner_delete" on public.properties;
create policy "properties_owner_delete"
  on public.properties
  for delete
  to authenticated
  using (
    agent_id = (select public.current_agent_id())
    and status in ('draft', 'archived')
  );
