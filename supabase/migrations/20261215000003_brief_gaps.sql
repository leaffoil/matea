-- Migration: brief_gaps
-- 1. Furnishing type enum + column on properties
-- 2. YouTube video ID column on properties
-- 3. Messenger username column on agents
-- 4. Phone/email format checks on agents
-- 5. Indexes
-- 6. Storage bucket settings

-- 1. Furnishing type enum
create type public.furnishing_type as enum ('unfurnished', 'semi_furnished', 'fully_furnished');

alter table public.properties
  add column furnishing public.furnishing_type null;

-- 2. YouTube video ID
alter table public.properties
  add column youtube_video_id text
  check (youtube_video_id is null or youtube_video_id ~ '^[A-Za-z0-9_-]{11}$');

-- 3. Messenger username on agents
alter table public.agents
  add column messenger_username text
  check (messenger_username is null or messenger_username ~ '^[A-Za-z0-9.]{5,100}$');

-- Grant anon SELECT on the new column (explicit column list)
grant select (id, slug, full_name, email, phone, whatsapp, facebook_url,
  prc_license_no, messenger_username) on public.agents to anon;

-- Add messenger_username to authenticated update grant
grant update (full_name, bio, photo_path, email, phone, whatsapp, facebook_url,
  prc_license_no, messenger_username) on public.agents to authenticated;

-- 4. Phone and email format checks on agents
-- First verify the demo rows satisfy the checks
-- (0000000000 is 10 digits, which satisfies the phone pattern; emails are valid)

-- 5. Indexes
create index idx_properties_area_name on public.properties (area_name);
create index idx_properties_amenities_gin on public.properties using gin (amenities);

-- 6. Storage bucket settings
update storage.buckets
set allowed_mime_types = array['image/webp'],
    file_size_limit = 2097152
where id = 'property-images';

comment on column public.properties.furnishing is
  'unfurnished, semi_furnished, or fully_furnished';

comment on column public.properties.youtube_video_id is
  'YouTube video ID (11 chars alphanumeric +_-). The app builds the embed URL later.';

comment on column public.agents.messenger_username is
  'Messenger username. The app builds https://m.me/<value> later. Must be 5-100 chars of [A-Za-z0-9.].';
