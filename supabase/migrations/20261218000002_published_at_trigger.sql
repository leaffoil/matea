-- published_at is owned by the database:
-- - INSERT: active -> now(); otherwise null (ignore any client value)
-- - UPDATE: keep OLD.published_at when already set; otherwise set now() on
--   becoming active; otherwise keep null.
-- Leaving active never clears published_at.
--
-- Rollback:
--   drop trigger if exists properties_set_published_at on public.properties;
--   drop function if exists public.set_published_at();

create or replace function public.set_published_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.published_at := case when new.status = 'active' then now() else null end;
  elsif old.published_at is not null then
    new.published_at := old.published_at;
  elsif new.status = 'active' then
    new.published_at := now();
  else
    new.published_at := null;
  end if;

  return new;
end;
$$;

create trigger properties_set_published_at
  before insert or update on public.properties
  for each row
  execute function public.set_published_at();
