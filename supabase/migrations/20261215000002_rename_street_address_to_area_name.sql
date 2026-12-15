-- Migration: rename_street_address_to_area_name
-- Rename street_address column to area_name with updated comments.
-- Public. Subdivision, village, building or street name. Must NOT contain a house or lot number.
-- latitude/longitude are now at subdivision entrance/center level.

alter table public.properties rename column street_address to area_name;

comment on column public.properties.area_name is
  'Public. Subdivision, village, building or street name. Must NOT contain a house or lot number.';

comment on column public.properties.latitude is
  'Public. Pin at the subdivision entrance or center, never the specific house.';

comment on column public.properties.longitude is
  'Public. Pin at the subdivision entrance or center, never the specific house.';
