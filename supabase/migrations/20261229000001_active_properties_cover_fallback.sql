-- Prefer the explicit cover photo, then fall back to the first photo by
-- sort_order, created_at and id so listings with images never advertise a null
-- cover just because no row is marked is_cover.
--
-- Rollback:
--   create or replace view public.active_properties
--   with (security_invoker = true)
--   as
--   select
--     p.id, p.agent_id, p.slug, p.title, p.description, p.listing_type,
--     p.property_type, p.price, p.price_period, p.bedrooms, p.bathrooms,
--     p.parking_slots, p.floor_area_sqm, p.lot_area_sqm, p.province, p.city,
--     p.barangay, p.area_name, p.amenities, p.is_featured, p.furnishing,
--     p.youtube_video_id, p.published_at,
--     (
--       select pi.storage_path
--       from public.property_images pi
--       where pi.property_id = p.id
--         and pi.is_cover
--       limit 1
--     ) as cover_image_path,
--     p.property_condition
--   from public.properties p
--   where p.status = 'active';

create or replace view public.active_properties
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
    order by pi.is_cover desc, pi.sort_order, pi.created_at, pi.id
    limit 1
  ) as cover_image_path,
  p.property_condition
from public.properties p
where p.status = 'active';

revoke all on public.active_properties from public, anon, authenticated;
grant select on public.active_properties to anon, authenticated;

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
end;
$$;
