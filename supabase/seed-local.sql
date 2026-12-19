-- Local-only verification seed. Do not apply to any remote project.
-- Run against the local stack with:
--   docker exec -i supabase_db_matea psql -U postgres -d postgres < supabase/seed-local.sql
--
-- Contains fake data only (no secrets or real contact details).
-- - 1 active agent and 1 inactive agent
-- - 1 active property owned by the active agent, with a cover image row
-- - 1 draft property owned by the active agent

begin;

insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
values
  (
    '00000000-0000-0000-0000-000000000000',
    '11111111-1111-4111-8111-111111111111',
    'authenticated',
    'authenticated',
    'local-seed-active-agent@example.test',
    now(),
    '{"provider":"email","providers":["email"]}',
    '{}',
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '22222222-2222-4222-8222-222222222222',
    'authenticated',
    'authenticated',
    'local-seed-inactive-agent@example.test',
    now(),
    '{"provider":"email","providers":["email"]}',
    '{}',
    now(),
    now()
  )
on conflict (id) do update
set
  email = excluded.email,
  email_confirmed_at = excluded.email_confirmed_at,
  updated_at = excluded.updated_at;

insert into public.agents (
  id,
  user_id,
  slug,
  full_name,
  bio,
  photo_path,
  email,
  phone,
  whatsapp,
  facebook_url,
  prc_license_no,
  messenger_username,
  is_active
)
values
  (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '11111111-1111-4111-8111-111111111111',
    'local-seed-active-agent',
    'Local Seed Active Agent',
    'Local-only seed agent (active).',
    'agents/local-seed-active.webp',
    'active-agent@example.test',
    '09171234567',
    '09171234567',
    'https://example.test/local-seed-active',
    'LOCAL-SEED-0001',
    'local.seed.active',
    true
  ),
  (
    'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    '22222222-2222-4222-8222-222222222222',
    'local-seed-inactive-agent',
    'Local Seed Inactive Agent',
    'Local-only seed agent (inactive).',
    'agents/local-seed-inactive.webp',
    'inactive-agent@example.test',
    '09171234568',
    '09171234568',
    'https://example.test/local-seed-inactive',
    'LOCAL-SEED-0002',
    'local.seed.inactive',
    false
  )
on conflict (id) do update
set
  user_id = excluded.user_id,
  slug = excluded.slug,
  full_name = excluded.full_name,
  bio = excluded.bio,
  photo_path = excluded.photo_path,
  email = excluded.email,
  phone = excluded.phone,
  whatsapp = excluded.whatsapp,
  facebook_url = excluded.facebook_url,
  prc_license_no = excluded.prc_license_no,
  messenger_username = excluded.messenger_username,
  is_active = excluded.is_active;

insert into public.properties (
  id,
  agent_id,
  slug,
  title,
  description,
  listing_type,
  property_type,
  status,
  price,
  price_period,
  bedrooms,
  bathrooms,
  parking_slots,
  floor_area_sqm,
  lot_area_sqm,
  province,
  city,
  barangay,
  area_name,
  latitude,
  longitude,
  amenities,
  is_featured,
  furnishing,
  property_condition,
  published_at
)
values
  (
    'c0000000-0000-4000-8000-000000000001',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'local-seed-active-property',
    'Local Seed Active Property',
    'Local-only seed property (active).',
    'sale',
    'house_and_lot',
    'active',
    1500000,
    null,
    3,
    2,
    1,
    120,
    200,
    'Metro Manila',
    'Makati',
    'Poblacion',
    'Local Seed Area',
    14.5547,
    121.0244,
    array['parking', 'garden'],
    true,
    'semi_furnished',
    'resale',
    now()
  ),
  (
    'c0000000-0000-4000-8000-000000000002',
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'local-seed-draft-property',
    'Local Seed Draft Property',
    'Local-only seed property (draft).',
    'sale',
    'condo',
    'draft',
    1200000,
    null,
    2,
    1,
    1,
    65,
    null,
    'Metro Manila',
    'Taguig',
    'Fort Bonifacio',
    'Local Seed Draft Area',
    14.5176,
    121.0509,
    array['security'],
    false,
    'unfurnished',
    'brand_new',
    null
  )
on conflict (id) do update
set
  agent_id = excluded.agent_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  listing_type = excluded.listing_type,
  property_type = excluded.property_type,
  status = excluded.status,
  price = excluded.price,
  price_period = excluded.price_period,
  bedrooms = excluded.bedrooms,
  bathrooms = excluded.bathrooms,
  parking_slots = excluded.parking_slots,
  floor_area_sqm = excluded.floor_area_sqm,
  lot_area_sqm = excluded.lot_area_sqm,
  province = excluded.province,
  city = excluded.city,
  barangay = excluded.barangay,
  area_name = excluded.area_name,
  latitude = excluded.latitude,
  longitude = excluded.longitude,
  amenities = excluded.amenities,
  is_featured = excluded.is_featured,
  furnishing = excluded.furnishing,
  property_condition = excluded.property_condition,
  published_at = excluded.published_at;

insert into public.property_images (
  id,
  property_id,
  storage_path,
  alt_text,
  sort_order,
  is_cover
)
values (
  'd0000000-0000-4000-8000-000000000001',
  'c0000000-0000-4000-8000-000000000001',
  'local-seed/active-property-cover.webp',
  'Local seed active property cover image',
  1,
  true
)
on conflict (id) do update
set
  property_id = excluded.property_id,
  storage_path = excluded.storage_path,
  alt_text = excluded.alt_text,
  sort_order = excluded.sort_order,
  is_cover = excluded.is_cover;

commit;
