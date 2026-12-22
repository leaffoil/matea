-- Group A (#1): inactive agents must not keep owner access.
--
-- current_agent_id() returns null for an inactive agent, so every owner policy
-- and storage policy that uses it denies inactive agents. Agent self-read is a
-- separate policy so the app can still load the inactive row and show the
-- "No access" screen. Agents cannot change their own is_active flag in either
-- direction (USING must be active; WITH CHECK must stay active).
--
-- Rollback:
--   drop policy if exists "agents_owner_select" on public.agents;
--   drop policy if exists "agents_owner_update" on public.agents;
--   create policy "agents_owner_update" on public.agents
--     for update to authenticated
--     using (user_id = auth.uid())
--     with check (user_id = auth.uid());
--   create or replace function public.current_agent_id()
--   returns uuid language sql stable security definer set search_path = ''
--   as $$ select id from public.agents where user_id = auth.uid(); $$;

create or replace function public.current_agent_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id
  from public.agents
  where user_id = auth.uid()
    and is_active = true;
$$;

revoke execute on function public.current_agent_id() from public, anon;
grant execute on function public.current_agent_id() to authenticated;

drop policy if exists "agents_owner_select" on public.agents;
create policy "agents_owner_select"
  on public.agents
  for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "agents_owner_update" on public.agents;
create policy "agents_owner_update"
  on public.agents
  for update
  to authenticated
  using (user_id = auth.uid() and is_active = true)
  with check (user_id = auth.uid() and is_active = true);
