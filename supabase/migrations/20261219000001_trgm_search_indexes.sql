-- Phase 0: keyword search support via pg_trgm trigram GIN indexes.
-- Minimum needed for public keyword search: title, city, area_name.
--
-- Rollback:
--   drop index if exists public.idx_properties_title_trgm;
--   drop index if exists public.idx_properties_city_trgm;
--   drop index if exists public.idx_properties_area_name_trgm;
--   drop extension if exists pg_trgm;

create extension if not exists pg_trgm with schema extensions;

create index idx_properties_title_trgm
  on public.properties using gin (title extensions.gin_trgm_ops);

create index idx_properties_city_trgm
  on public.properties using gin (city extensions.gin_trgm_ops);

create index idx_properties_area_name_trgm
  on public.properties using gin (area_name extensions.gin_trgm_ops);
