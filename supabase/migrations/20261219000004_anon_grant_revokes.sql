-- Phase 0: revoke anon inquiry INSERT and anon SELECT on property coordinates.
--
-- The inquiries_public_insert RLS policy is intentionally left in place; only
-- the anon grant is revoked.
--
-- PostgreSQL table-level SELECT overrides column-level revokes, so the anon
-- table-level SELECT on properties is replaced with an explicit column list
-- that omits latitude and longitude.
--
-- Rollback:
--   revoke select on public.properties from anon;
--   grant select on public.properties to anon;
--   revoke insert on public.inquiries from anon;
--   grant insert (property_id, agent_id, name, email, phone, message, status)
--     on public.inquiries to anon;

revoke insert on public.inquiries from anon;

revoke select on public.properties from anon;
grant select (
  id, agent_id, slug, title, description, listing_type, property_type, status,
  price, price_period, bedrooms, bathrooms, parking_slots, floor_area_sqm,
  lot_area_sqm, province, city, barangay, area_name, amenities, is_featured,
  published_at, created_at, updated_at, furnishing, youtube_video_id,
  property_condition
) on public.properties to anon;
