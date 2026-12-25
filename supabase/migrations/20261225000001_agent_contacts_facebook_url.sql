-- Expose agents.facebook_url through the public agent_contacts view.
--
-- security_invoker=true keeps the view subject to agents_public_select RLS, so
-- anon still sees active agents only. Only facebook_url is added to anon's
-- column grants on the base agents table.
--
-- Rollback:
--   revoke select (facebook_url) on public.agents from anon;
--   drop view public.agent_contacts;
--   create view public.agent_contacts
--   with (security_invoker = true)
--   as
--   select
--     a.id,
--     a.full_name,
--     a.phone,
--     a.email,
--     a.whatsapp,
--     a.messenger_username,
--     a.photo_path
--   from public.agents a;
--   revoke all on public.agent_contacts from public, anon, authenticated;
--   grant select on public.agent_contacts to anon, authenticated;

grant select (facebook_url) on public.agents to anon;

create or replace view public.agent_contacts
with (security_invoker = true)
as
select
  a.id,
  a.full_name,
  a.phone,
  a.email,
  a.whatsapp,
  a.messenger_username,
  a.photo_path,
  a.facebook_url
from public.agents a;
