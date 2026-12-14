-- Phase 1: initial schema, RLS, grants, and storage.
-- Hosted project settings: auto-grant API access to new tables is DISABLED and
-- auto-enable RLS is ENABLED, so every table gets explicit GRANTs and RLS is
-- enabled explicitly below.

-- Enums ---------------------------------------------------------------------

create type public.listing_type as enum ('sale', 'rent');

create type public.property_type as enum (
  'house_and_lot',
  'condo',
  'townhouse',
  'lot',
  'commercial',
  'apartment',
  'other'
);

create type public.property_status as enum (
  'draft',
  'active',
  'reserved',
  'sold',
  'rented',
  'archived'
);

create type public.inquiry_status as enum ('new', 'contacted', 'closed');

-- Tables --------------------------------------------------------------------

create table public.agents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  full_name text not null,
  bio text,
  photo_path text,
  email text,
  phone text,
  whatsapp text,
  facebook_url text,
  prc_license_no text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.properties (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.agents (id),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null,
  description text,
  listing_type public.listing_type not null,
  property_type public.property_type not null,
  status public.property_status not null default 'draft',
  price numeric(14, 2) not null check (price >= 0),
  price_period text check (price_period in ('monthly', 'yearly') or price_period is null),
  bedrooms smallint check (bedrooms >= 0),
  bathrooms numeric(3, 1) check (bathrooms >= 0),
  parking_slots smallint check (parking_slots >= 0),
  floor_area_sqm numeric(10, 2) check (floor_area_sqm >= 0),
  lot_area_sqm numeric(12, 2) check (lot_area_sqm >= 0),
  province text,
  city text,
  barangay text,
  street_address text,
  latitude numeric(9, 6) check (latitude between -90 and 90),
  longitude numeric(9, 6) check (longitude between -180 and 180),
  amenities text[] not null default '{}',
  is_featured boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.property_images (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties (id) on delete cascade,
  storage_path text not null,
  alt_text text,
  sort_order integer not null default 0,
  is_cover boolean not null default false,
  created_at timestamptz not null default now()
);

-- At most one cover image per property.
create unique index property_images_one_cover_idx
  on public.property_images (property_id)
  where is_cover;

create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  property_id uuid references public.properties (id) on delete set null,
  agent_id uuid not null references public.agents (id),
  name text not null check (char_length(name) between 1 and 100),
  email text check (char_length(email) <= 254),
  phone text check (char_length(phone) <= 30),
  message text not null check (char_length(message) between 1 and 2000),
  status public.inquiry_status not null default 'new',
  created_at timestamptz not null default now(),
  constraint inquiries_contact_check check (email is not null or phone is not null)
);

-- Indexes -------------------------------------------------------------------

create index properties_status_listing_city_idx
  on public.properties (status, listing_type, city);
create index properties_price_idx on public.properties (price);
create index properties_published_at_idx on public.properties (published_at desc);
create index properties_agent_id_idx on public.properties (agent_id);
create index property_images_property_sort_idx
  on public.property_images (property_id, sort_order);
create index inquiries_agent_created_idx
  on public.inquiries (agent_id, created_at desc);
create index inquiries_property_id_idx on public.inquiries (property_id);

-- Triggers and functions ----------------------------------------------------

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger properties_set_updated_at
  before update on public.properties
  for each row
  execute function public.set_updated_at();

-- Resolves the calling user's agents.id. Security definer so RLS policies on
-- properties/property_images/inquiries can look it up without recursing into
-- agents RLS.
create function public.current_agent_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.agents where user_id = auth.uid();
$$;

revoke execute on function public.current_agent_id() from public, anon;
grant execute on function public.current_agent_id() to authenticated;

-- RLS -----------------------------------------------------------------------

alter table public.agents enable row level security;
alter table public.properties enable row level security;
alter table public.property_images enable row level security;
alter table public.inquiries enable row level security;

-- agents: public read of active agents, owner updates only. Agent rows are
-- created manually by the admin, so there are no API INSERT/DELETE policies.
create policy "agents_public_select"
  on public.agents
  for select
  to anon, authenticated
  using (is_active = true);

create policy "agents_owner_update"
  on public.agents
  for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- properties: publicly visible statuses, plus full owner access to own rows.
create policy "properties_public_select"
  on public.properties
  for select
  to anon, authenticated
  using (status in ('active', 'reserved', 'sold', 'rented'));

create policy "properties_owner_select"
  on public.properties
  for select
  to authenticated
  using (agent_id = public.current_agent_id());

create policy "properties_owner_insert"
  on public.properties
  for insert
  to authenticated
  with check (agent_id = public.current_agent_id());

create policy "properties_owner_update"
  on public.properties
  for update
  to authenticated
  using (agent_id = public.current_agent_id())
  with check (agent_id = public.current_agent_id());

create policy "properties_owner_delete"
  on public.properties
  for delete
  to authenticated
  using (agent_id = public.current_agent_id() and status = 'draft');

-- property_images: the EXISTS subquery against properties is itself subject to
-- properties RLS, so images are only visible when the parent property is
-- visible to the caller (public status, or the caller's own property).
create policy "property_images_public_select"
  on public.property_images
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.properties p
      where p.id = property_images.property_id
    )
  );

create policy "property_images_owner_insert"
  on public.property_images
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.properties p
      where p.id = property_images.property_id
        and p.agent_id = public.current_agent_id()
    )
  );

create policy "property_images_owner_update"
  on public.property_images
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.properties p
      where p.id = property_images.property_id
        and p.agent_id = public.current_agent_id()
    )
  )
  with check (
    exists (
      select 1
      from public.properties p
      where p.id = property_images.property_id
        and p.agent_id = public.current_agent_id()
    )
  );

create policy "property_images_owner_delete"
  on public.property_images
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.properties p
      where p.id = property_images.property_id
        and p.agent_id = public.current_agent_id()
    )
  );

-- inquiries: anyone may submit a new inquiry, but only for an active agent and
-- (when tied to a property) only for that property's agent and only for a
-- property the caller can see (the EXISTS again respects properties RLS, so
-- draft/archived properties are rejected). No anon SELECT.
create policy "inquiries_public_insert"
  on public.inquiries
  for insert
  to anon, authenticated
  with check (
    status = 'new'
    and exists (
      select 1
      from public.agents a
      where a.id = inquiries.agent_id
        and a.is_active
    )
    and (
      property_id is null
      or exists (
        select 1
        from public.properties p
        where p.id = inquiries.property_id
          and p.agent_id = inquiries.agent_id
      )
    )
  );

create policy "inquiries_owner_select"
  on public.inquiries
  for select
  to authenticated
  using (agent_id = public.current_agent_id());

create policy "inquiries_owner_update"
  on public.inquiries
  for update
  to authenticated
  using (agent_id = public.current_agent_id())
  with check (agent_id = public.current_agent_id());

-- Grants --------------------------------------------------------------------
-- Start from nothing, then grant the minimum each API role needs.

revoke all on public.agents, public.properties, public.property_images, public.inquiries
  from anon, authenticated;

-- anon: read public content, submit inquiries.
grant select on public.properties to anon;
grant select on public.property_images to anon;
grant select (
  id, slug, full_name, bio, photo_path, email, phone, whatsapp, facebook_url,
  prc_license_no, created_at, is_active
) on public.agents to anon;
grant insert (property_id, agent_id, name, email, phone, message, status)
  on public.inquiries to anon;

-- authenticated: same as anon, plus owner-only writes.
grant select on public.properties to authenticated;
grant insert, update, delete on public.properties to authenticated;
grant select on public.property_images to authenticated;
grant insert, update, delete on public.property_images to authenticated;
grant select on public.agents to authenticated;
grant update on public.agents to authenticated;
grant insert (property_id, agent_id, name, email, phone, message, status)
  on public.inquiries to authenticated;
grant select on public.inquiries to authenticated;
grant update (status) on public.inquiries to authenticated;

-- Storage -------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'property-images',
  'property-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
);

-- Object paths follow {agent_id}/{property_id}/{filename}. There is
-- deliberately no SELECT policy: the bucket is public, so public URLs work
-- without one, and no listing of the bucket is possible.
create policy "property_images_storage_insert"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'property-images'
    and (storage.foldername(name))[1] = public.current_agent_id()::text
  );

create policy "property_images_storage_update"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'property-images'
    and (storage.foldername(name))[1] = public.current_agent_id()::text
  )
  with check (
    bucket_id = 'property-images'
    and (storage.foldername(name))[1] = public.current_agent_id()::text
  );

create policy "property_images_storage_delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'property-images'
    and (storage.foldername(name))[1] = public.current_agent_id()::text
  );
