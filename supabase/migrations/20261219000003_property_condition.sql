-- Phase 0: optional property_condition field on properties and the public view.
--
-- Rollback:
--   drop view public.active_properties;
--   create view public.active_properties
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
--       where pi.property_id = p.id and pi.is_cover
--       limit 1
--     ) as cover_image_path
--   from public.properties p
--   where p.status = 'active';
--   revoke all on public.active_properties from public, anon, authenticated;
--   grant select on public.active_properties to anon, authenticated;
--   alter table public.properties drop column property_condition;

alter table public.properties
  add column property_condition text
  constraint properties_property_condition_check
  check (
    property_condition is null
    or property_condition in (
      'brand_new',
      'resale',
      'pre_selling',
      'under_construction'
    )
  );

comment on column public.properties.property_condition is
  'Optional condition: brand_new, resale, pre_selling, or under_construction.';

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
      and pi.is_cover
    limit 1
  ) as cover_image_path,
  p.property_condition
from public.properties p
where p.status = 'active';
