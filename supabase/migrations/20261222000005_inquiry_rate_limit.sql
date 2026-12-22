-- Group F step 1 (#6): service-only submission path groundwork.
--
-- Adds a private per-IP-hash rate-limit table and function for the
-- submit-inquiry Edge Function. submit_inquiry is updated to expose one generic
-- duplicate throttle (MI011) for both email and phone duplicates, grants
-- service_role execute, and keeps the existing anon/authenticated grant until
-- the Edge Function and form are live (revoked separately from supabase/held
-- after rollout smoke tests pass; see docs/ROLLOUT.md).
--
-- Rate rows store only salted hashes computed by the Edge Function, never raw
-- IPs. Rows older than one day are deleted opportunistically on each check.
--
-- Rollback:
--   drop function if exists public.consume_inquiry_rate_limit(text, integer, integer);
--   drop table if exists public.inquiry_rate_limits;
--   grant execute on function public.submit_inquiry(uuid, uuid, text, text, text, text)
--     to anon, authenticated;
--   (then restore the previous submit_inquiry definition from 20261219000006)

create table public.inquiry_rate_limits (
  ip_hash text not null check (ip_hash ~ '^[0-9a-f]{64}$'),
  window_start timestamptz not null,
  request_count integer not null check (request_count > 0),
  updated_at timestamptz not null default now(),
  primary key (ip_hash, window_start)
);

create index idx_inquiry_rate_limits_updated_at
  on public.inquiry_rate_limits (updated_at);

alter table public.inquiry_rate_limits enable row level security;

revoke all on table public.inquiry_rate_limits
  from public, anon, authenticated, service_role;

create function public.consume_inquiry_rate_limit(
  p_ip_hash text,
  p_limit integer default 10,
  p_window_seconds integer default 600
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window_seconds integer := greatest(least(coalesce(p_window_seconds, 600), 86400), 1);
  v_limit integer := greatest(least(coalesce(p_limit, 10), 1000), 1);
  v_window_start timestamptz;
  v_count integer;
begin
  if p_ip_hash is null or p_ip_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'A 64-character lowercase hex IP hash is required.';
  end if;

  v_window_start := pg_catalog.to_timestamp(
    pg_catalog.floor(
      pg_catalog.date_part('epoch', pg_catalog.now()) / v_window_seconds
    ) * v_window_seconds
  );

  insert into public.inquiry_rate_limits (ip_hash, window_start, request_count, updated_at)
  values (p_ip_hash, v_window_start, 1, pg_catalog.now())
  on conflict (ip_hash, window_start)
  do update set
    request_count = public.inquiry_rate_limits.request_count + 1,
    updated_at = pg_catalog.now()
  returning request_count into v_count;

  delete from public.inquiry_rate_limits
  where updated_at < pg_catalog.now() - '1 day'::pg_catalog.interval;

  return v_count <= v_limit;
end;
$$;

revoke all on function public.consume_inquiry_rate_limit(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_inquiry_rate_limit(text, integer, integer)
  to service_role;

create or replace function public.submit_inquiry(
  p_agent_id uuid,
  p_property_id uuid,
  p_name text,
  p_email text,
  p_phone text,
  p_message text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := pg_catalog.btrim(coalesce(p_name, ''));
  v_message text := pg_catalog.btrim(coalesce(p_message, ''));
  v_email text := nullif(pg_catalog.btrim(coalesce(p_email, '')), '');
  v_phone text := nullif(pg_catalog.btrim(coalesce(p_phone, '')), '');
  v_agent_id uuid;
  v_property_agent_id uuid;
  v_property_status public.property_status;
  v_agent_active boolean;
  v_agent_count integer;
  v_inquiry_id uuid;
begin
  if pg_catalog.char_length(v_name) < 1 or pg_catalog.char_length(v_name) > 100 then
    raise exception using
      errcode = 'MI001',
      message = 'Name must be 1 to 100 characters.';
  end if;

  if pg_catalog.char_length(v_message) < 1 or pg_catalog.char_length(v_message) > 2000 then
    raise exception using
      errcode = 'MI002',
      message = 'Message must be 1 to 2000 characters.';
  end if;

  if v_email is not null and pg_catalog.char_length(v_email) > 254 then
    raise exception using
      errcode = 'MI003',
      message = 'Email must be at most 254 characters.';
  end if;

  if v_email is not null
    and v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception using
      errcode = 'MI004',
      message = 'Email format is invalid.';
  end if;

  if v_phone is not null and pg_catalog.char_length(v_phone) > 30 then
    raise exception using
      errcode = 'MI005',
      message = 'Phone must be at most 30 characters.';
  end if;

  if v_email is null and v_phone is null then
    raise exception using
      errcode = 'MI006',
      message = 'At least one of email or phone is required.';
  end if;

  if p_property_id is not null then
    select p.agent_id, p.status
      into v_property_agent_id, v_property_status
    from public.properties p
    where p.id = p_property_id;

    if not found then
      raise exception using
        errcode = 'MI007',
        message = 'Property does not exist.';
    end if;

    if v_property_status <> 'active' then
      raise exception using
        errcode = 'MI008',
        message = 'Property is not active.';
    end if;

    v_agent_id := v_property_agent_id;
  else
    if p_agent_id is null then
      raise exception using
        errcode = 'MI009',
        message = 'Agent is required when no property is given.';
    end if;
    v_agent_id := p_agent_id;
  end if;

  select a.is_active
    into v_agent_active
  from public.agents a
  where a.id = v_agent_id;

  if not found or not v_agent_active then
    raise exception using
      errcode = 'MI010',
      message = 'Agent does not exist or is not active.';
  end if;

  -- shortcut: throttle checks are not atomic across concurrent requests; use
  -- advisory locks if concurrent duplicate abuse appears. The Edge Function
  -- rate limit is atomic via consume_inquiry_rate_limit.
  if (v_email is not null and exists (
    select 1
    from public.inquiries i
    where i.email is not null
      and pg_catalog.lower(i.email) = pg_catalog.lower(v_email)
      and i.created_at >= pg_catalog.now() - '10 minutes'::pg_catalog.interval
  )) or (v_phone is not null and exists (
    select 1
    from public.inquiries i
    where i.phone = v_phone
      and i.created_at >= pg_catalog.now() - '10 minutes'::pg_catalog.interval
  )) then
    raise exception using
      errcode = 'MI011',
      message = 'Too many inquiries were submitted recently; try again later.';
  end if;

  select count(*)
    into v_agent_count
  from public.inquiries i
  where i.agent_id = v_agent_id
    and i.created_at >= pg_catalog.now() - '1 hour'::pg_catalog.interval;

  if v_agent_count >= 30 then
    raise exception using
      errcode = 'MI013',
      message = 'This agent has received too many inquiries in the last hour; try again later.';
  end if;

  insert into public.inquiries (
    property_id,
    agent_id,
    name,
    email,
    phone,
    message,
    status
  )
  values (
    p_property_id,
    v_agent_id,
    v_name,
    v_email,
    v_phone,
    v_message,
    'new'
  )
  returning id into v_inquiry_id;

  return v_inquiry_id;
end;
$$;

revoke all on function public.submit_inquiry(uuid, uuid, text, text, text, text)
  from public, anon;
grant execute on function public.submit_inquiry(uuid, uuid, text, text, text, text)
  to anon, authenticated, service_role;
