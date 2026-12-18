-- Active listings must have enough information to be public.
-- Every clause coalesces or checks null so a missing value makes the check
-- FALSE (not NULL); a CHECK passes on NULL.
-- price_period rules are already enforced by properties_listing_price_period_check.
--
-- Rollback:
--   alter table public.properties drop constraint properties_active_complete_check;

alter table public.properties
  add constraint properties_active_complete_check
  check (
    status <> 'active'
    or (
      btrim(coalesce(title, '')) <> ''
      and btrim(coalesce(city, '')) <> ''
      and btrim(coalesce(area_name, '')) <> ''
      and price is not null
      and price > 0
    )
  );

comment on constraint properties_active_complete_check on public.properties
  is 'An active listing requires non-blank title, city and area_name, and price > 0.';
