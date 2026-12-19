-- Phase 0: public read views with security_invoker = true.
--
-- Both views run with the caller's privileges and RLS:
-- - active_properties filters properties to status = 'active'; its cover
--   subquery is also subject to property_images RLS.
-- - agent_contacts relies on agents RLS (agents_public_select: is_active = true)
--   for active-only rows. is_active is deliberately not in the view predicate
--   because RLS handles it, so anon does not need (and does not get) SELECT on
--   is_active.
--
-- The anon base-table grants on agents are narrowed to the same seven columns
-- used by agent_contacts; excluded/internal agent columns become permission
-- denied from the base table as well as absent from the view.
--
-- Rollback:
--   revoke select on public.agents from anon;
--   grant select (
--     id, slug, full_name, bio, photo_path, email, phone, whatsapp, facebook_url,
--     prc_license_no, created_at, is_active, messenger_username
--   ) on public.agents to anon;
--   drop view if exists public.agent_contacts;
--   drop view if exists public.active_properties;

create view public.active_properties
with (security_invoker = true)
as
select
  p.id,
  p.agent_id,
  p.slug,
  p.title,
  p.description,
  p.listing_type,
  p.property_type,
  p.price,
  p.price_period,
  p.bedrooms,
  p.bathrooms,
  p.parking_slots,
  p.floor_area_sqm,
  p.lot_area_sqm,
  p.province,
  p.city,
  p.barangay,
  p.area_name,
  p.amenities,
  p.is_featured,
  p.furnishing,
  p.youtube_video_id,
  p.published_at,
  (
    select pi.storage_path
    from public.property_images pi
    where pi.property_id = p.id
      and pi.is_cover
    limit 1
  ) as cover_image_path
from public.properties p
where p.status = 'active';

create view public.agent_contacts
with (security_invoker = true)
as
-- is_active is deliberately not in this view predicate; agents_public_select
-- RLS filters to active agents without requiring anon SELECT on is_active.
select
  a.id,
  a.full_name,
  a.phone,
  a.email,
  a.whatsapp,
  a.messenger_username,
  a.photo_path
from public.agents a;

revoke all on public.active_properties, public.agent_contacts
  from public, anon, authenticated;
grant select on public.active_properties, public.agent_contacts
  to anon, authenticated;

-- Replace anon's broad agent column list with the public contact columns.
revoke select on public.agents from anon;
grant select (
  id, full_name, phone, email, whatsapp, messenger_username, photo_path
) on public.agents to anon;
