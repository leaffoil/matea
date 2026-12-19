-- Phase 0: public inquiry submission RPC.
--
-- Adds public.submit_inquiry so anon and authenticated callers can submit an
-- inquiry without direct INSERT access to public.inquiries. The function never
-- accepts status and always inserts status = 'new'.
--
-- If p_property_id is given, the property must exist and be active; its
-- agent_id becomes the inquiry's agent_id and p_agent_id is ignored if it
-- differs. Without a property, p_agent_id is required. The resolved agent must
-- be active in both paths.
--
-- Throttle indexes:
--   idx_inquiries_lower_email_created_at - recent duplicate email lookup
--   idx_inquiries_phone_created_at       - recent duplicate phone lookup
-- The per-agent hourly cap uses the existing inquiries_agent_created_idx index.
--
-- Policy change: inquiries_public_insert is restricted to authenticated only,
-- keeping the policy but removing the anon policy path.
--
-- Rollback (also restore the old policy roles first):
--   alter policy "inquiries_public_insert" on public.inquiries
--     to anon, authenticated;
--   drop function if exists public.submit_inquiry(
--     uuid, uuid, text, text, text, text
--   );
--   drop index if exists public.idx_inquiries_lower_email_created_at;
--   drop index if exists public.idx_inquiries_phone_created_at;

create function public.submit_inquiry(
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
  -- advisory locks or a rate-limit table if concurrent abuse appears.
  if v_email is not null and exists (
    select 1
    from public.inquiries i
    where i.email is not null
      and pg_catalog.lower(i.email) = pg_catalog.lower(v_email)
      and i.created_at >= pg_catalog.now() - '10 minutes'::pg_catalog.interval
  ) then
    raise exception using
      errcode = 'MI011',
      message = 'An inquiry with this email was submitted recently; try again later.';
  end if;

  if v_phone is not null and exists (
    select 1
    from public.inquiries i
    where i.phone = v_phone
      and i.created_at >= pg_catalog.now() - '10 minutes'::pg_catalog.interval
  ) then
    raise exception using
      errcode = 'MI012',
      message = 'An inquiry with this phone was submitted recently; try again later.';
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

revoke all on function public.submit_inquiry(uuid, uuid, text, text, text, text) from public;
grant execute on function public.submit_inquiry(uuid, uuid, text, text, text, text)
  to anon, authenticated;

alter policy "inquiries_public_insert"
  on public.inquiries
  to authenticated;

create index idx_inquiries_lower_email_created_at
  on public.inquiries (pg_catalog.lower(email), created_at desc)
  where email is not null;

create index idx_inquiries_phone_created_at
  on public.inquiries (phone, created_at desc)
  where phone is not null;
