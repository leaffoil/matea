-- Phase 3b: private-ish storage reads for owners, atomic image reordering,
-- and a hard 20-photo limit per listing.

-- Owners can list their own objects. There is deliberately no anon SELECT
-- policy, so the public bucket remains unlistable.
drop policy if exists "property_images_storage_select_own" on storage.objects;
create policy "property_images_storage_select_own"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'property-images'
    and (storage.foldername(name))[1] = (select public.current_agent_id())::text
  );

-- Reorder all images for one property in a single transaction. The first id
-- in the array becomes the cover and sort_order 0.
create or replace function public.reorder_property_images(
  p_property_id uuid,
  p_image_ids uuid[]
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_expected uuid[];
  v_updated integer;
begin
  if p_image_ids is null or cardinality(p_image_ids) = 0 then
    raise exception 'p_image_ids must not be empty';
  end if;

  if cardinality(p_image_ids) <> (
    select count(distinct image_id)
    from unnest(p_image_ids) as ids(image_id)
  ) then
    raise exception 'p_image_ids must not contain duplicates';
  end if;

  if not exists (
    select 1
    from public.properties
    where id = p_property_id
      and agent_id = public.current_agent_id()
  ) then
    raise exception 'property not found or not owned by caller';
  end if;

  select array_agg(id)
    into v_expected
    from public.property_images
    where property_id = p_property_id;

  if v_expected is null
     or cardinality(v_expected) <> cardinality(p_image_ids)
     or not (v_expected @> p_image_ids)
     or not (p_image_ids @> v_expected) then
    raise exception 'p_image_ids must exactly match the visible images for this property';
  end if;

  update public.property_images
    set is_cover = false
    where property_id = p_property_id;

  update public.property_images as image
    set sort_order = (ordered.ord - 1)::integer,
        is_cover = (ordered.ord = 1)
    from unnest(p_image_ids) with ordinality as ordered(id, ord)
    where image.id = ordered.id
      and image.property_id = p_property_id;

  get diagnostics v_updated = row_count;
  if v_updated <> cardinality(p_image_ids) then
    raise exception 'not all property images could be reordered';
  end if;
end;
$$;

revoke all on function public.reorder_property_images(uuid, uuid[]) from public, anon;
grant execute on function public.reorder_property_images(uuid, uuid[]) to authenticated;

-- Reject the 21st photo for a property.
create or replace function public.enforce_property_image_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (
    select count(*)
    from public.property_images
    where property_id = new.property_id
  ) >= 20 then
    raise exception 'A listing can have at most 20 photos';
  end if;

  return new;
end;
$$;

drop trigger if exists property_images_limit_20 on public.property_images;
create trigger property_images_limit_20
  before insert on public.property_images
  for each row
  execute function public.enforce_property_image_limit();

-- Fail the migration if any expected object is missing.
do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'property_images_storage_select_own'
  ) then
    raise exception 'property_images_storage_select_own policy is missing';
  end if;

  if not exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname = 'reorder_property_images'
  ) then
    raise exception 'reorder_property_images function is missing';
  end if;

  if not exists (
    select 1
    from pg_trigger
    where tgname = 'property_images_limit_20'
      and tgrelid = 'public.property_images'::regclass
      and not tgisinternal
  ) then
    raise exception 'property_images_limit_20 trigger is missing';
  end if;
end;
$$;
