-- Phase 0: keep province/city/barangay as text (no lookup tables) and add the
-- minimum composite btree index for Phase 1 location filtering.
--
-- Existing indexes kept:
-- - properties_status_listing_city_idx (status, listing_type, city)
-- - idx_properties_area_name (area_name)
--
-- Rollback:
--   drop index if exists public.idx_properties_location;

create index idx_properties_location
  on public.properties (province, city, barangay);
