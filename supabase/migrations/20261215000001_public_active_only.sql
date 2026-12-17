-- Migration: public_active_only
-- Make properties.public_select only show status='active' to anon users.
-- Properties with status reserved/sold/rented/draft/archived are owner-only.

-- Drop the existing public_select policy and recreate it with status='active' filter.
drop policy if exists "properties_public_select" on public.properties;
create policy "properties_public_select"
  on public.properties
  for select
  to anon, authenticated
  using (status = 'active');

comment on policy "properties_public_select" on public.properties
  is 'Only listings with status active are visible to anon/authenticated users. '
  'reserved, sold, rented, draft and archived are visible only to the owning agent.';
