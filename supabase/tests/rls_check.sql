-- RLS verification for the Phase 2 / brief schema.
-- Updated for: public_active_only policy, area_name column rename,
-- furnishing_type enum, youtube_video_id, messenger_username,
-- phone/email format checks, and new storage path rules.
--
-- Paste this whole file into the Supabase SQL editor (or run it with
-- `supabase db query --file supabase/tests/rls_check.sql --remote`).
-- It opens a transaction, builds fake fixtures, asserts the policies,
-- and rolls everything back. No real names, emails, phone numbers,
-- or license numbers are used, and nothing persists after ROLLBACK.
--
-- Expected output: a list of PASS notices. Any broken assertion raises an
-- exception and aborts the transaction.
--
-- The script is stage-aware: it passes both before the held migrations
-- (supabase/held, C2/F2 not applied) and after they are applied. See
-- docs/ROLLOUT.md for the local commands for both stages.

begin;

create schema rls_check;
grant usage on schema rls_check to anon, authenticated, service_role;

create function rls_check.expect(condition boolean, message text)
returns void
language plpgsql
as $$
begin
  if condition is not true then
    raise exception 'FAIL: %', message;
  end if;
  raise notice 'PASS: %', message;
end;
$$;

create function rls_check.expect_error(statement text, message text)
returns void
language plpgsql
as $$
begin
  begin
    execute statement;
  exception when others then
    raise notice 'PASS: % (SQLSTATE %)', message, sqlstate;
    return;
  end;
  raise exception 'FAIL: % (no error raised)', message;
end;
$$;

create function rls_check.expect_error_code(
  statement text,
  expected_sqlstate text,
  message text
)
returns void
language plpgsql
as $$
begin
  begin
    execute statement;
  exception when others then
    if sqlstate <> expected_sqlstate then
      raise exception 'FAIL: % (expected SQLSTATE %, got %)',
        message, expected_sqlstate, sqlstate;
    end if;
    raise notice 'PASS: % (SQLSTATE %)', message, sqlstate;
    return;
  end;
  raise exception 'FAIL: % (no error raised)', message;
end;
$$;

create function rls_check.expect_denied(statement text, message text)
returns void
language plpgsql
as $$
begin
  begin
    execute statement;
  exception when insufficient_privilege then
    raise notice 'PASS: % (SQLSTATE %)', message, sqlstate;
    return;
  end;
  raise exception 'FAIL: % (no permission denied error raised)', message;
end;
$$;

create function rls_check.expect_affected(
  statement text,
  expected bigint,
  message text
)
returns void
language plpgsql
as $$
declare
  actual bigint;
begin
  execute statement;
  get diagnostics actual = row_count;
  if actual is distinct from expected then
    raise exception 'FAIL: % (expected % rows, got %)', message, expected, actual;
  end if;
  raise notice 'PASS: %', message;
end;
$$;

select set_config(
  'rls_check.f2_revoked',
  (not has_function_privilege(
    'anon',
    'public.submit_inquiry(uuid, uuid, text, text, text, text)',
    'execute'
  ))::text,
  true
);

-- Fixtures ------------------------------------------------------------------

-- Fake auth users. No passwords or real addresses.

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'rls-check-owner@example.test'),
  ('22222222-2222-2222-2222-222222222222', 'rls-check-other@example.test'),
  ('33333333-3333-3333-3333-333333333333', 'rls-check-inactive@example.test');

insert into public.agents
  (id, user_id, slug, full_name, phone, email, messenger_username, facebook_url,
   is_active, photo_path)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
   '11111111-1111-1111-1111-111111111111',
   'rls-check-owner', 'Fake Owner Agent', '0000000000', 'owner@example.test', 'owner123',
   'https://www.facebook.com/fake.owner.agent', true,
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/profile.webp'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
   '22222222-2222-2222-2222-222222222222',
   'rls-check-other', 'Fake Other Agent', '0000000000', 'other@example.test', 'other456',
   null, true,
   null),
  ('cccccccc-cccc-cccc-cccc-cccccccccccc',
   '33333333-3333-3333-3333-333333333333',
   'rls-check-inactive', 'Fake Inactive Agent', '0000000000', 'inactive@example.test',
   'inactive789', 'https://www.facebook.com/fake.inactive.agent', false,
   'cccccccc-cccc-cccc-cccc-cccccccccccc/profile.webp');

insert into public.properties
  (id, agent_id, slug, title, listing_type, property_type, status, price,
   price_period, city, area_name, latitude, longitude, furnishing, youtube_video_id)
values
  ('d0000000-0000-0000-0000-000000000001',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rls-check-draft', 'Fake Draft',
   'sale', 'house_and_lot', 'draft', 1000000, null, 'Fake City',
   null, null, null, null, null),
  ('a0000000-0000-0000-0000-000000000001',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rls-check-active', 'Fake Active',
   'sale', 'house_and_lot', 'active', 1000000, null, 'Fake City',
   'Maple Street', 45.0, -73.0, 'semi_furnished', 'KX123456789'),
  ('a0000000-0000-0000-0000-000000000002',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rls-check-reserved', 'Fake Reserved',
   'sale', 'house_and_lot', 'reserved', 1000000, null, 'Fake City',
   null, null, null, null, null),
  ('a0000000-0000-0000-0000-000000000003',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rls-check-sold', 'Fake Sold',
   'sale', 'house_and_lot', 'sold', 1000000, null, 'Fake City',
   null, null, null, null, null),
  ('a0000000-0000-0000-0000-000000000004',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rls-check-rented', 'Fake Rented',
   'rent', 'house_and_lot', 'rented', 1000000, 'monthly', 'Fake City',
   null, null, null, null, null),
  ('a0000000-0000-0000-0000-000000000005',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rls-check-archived', 'Fake Archived',
   'sale', 'house_and_lot', 'archived', 1000000, null, 'Fake City',
   null, null, null, null, null),
  ('d0000000-0000-0000-0000-000000000002',
   'cccccccc-cccc-cccc-cccc-cccccccccccc', 'rls-check-inactive-draft',
   'Fake Inactive Draft', 'sale', 'house_and_lot', 'draft', 1000000, null,
   'Fake City', null, null, null, null, null);

insert into public.property_images (id, property_id, storage_path, is_cover) values
  ('10000000-0000-0000-0000-000000000001',
   'd0000000-0000-0000-0000-000000000001',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/d0000000-0000-0000-0000-000000000001/draft.webp',
   true),
   ('10000000-0000-0000-0000-000000000002',
   'a0000000-0000-0000-0000-000000000001',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/a0000000-0000-0000-0000-000000000001/active.webp',
   true),
   ('10000000-0000-0000-0000-000000000003',
   'a0000000-0000-0000-0000-000000000002',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/a0000000-0000-0000-0000-000000000002/reserved.webp',
   true),
   ('10000000-0000-0000-0000-000000000004',
   'a0000000-0000-0000-0000-000000000003',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/a0000000-0000-0000-0000-000000000003/sold.webp',
   true),
   ('10000000-0000-0000-0000-000000000005',
   'a0000000-0000-0000-0000-000000000004',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/a0000000-0000-0000-0000-000000000004/rented.webp',
   true),
   ('10000000-0000-0000-0000-000000000006',
   'a0000000-0000-0000-0000-000000000005',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/a0000000-0000-0000-0000-000000000005/archived.webp',
   true),
   ('10000000-0000-0000-0000-000000000007',
   'd0000000-0000-0000-0000-000000000002',
   'cccccccc-cccc-cccc-cccc-cccccccccccc/d0000000-0000-0000-0000-000000000002/inactive.webp',
   true);

insert into storage.objects (bucket_id, name) values
  ('property-images',
   'cccccccc-cccc-cccc-cccc-cccccccccccc/d0000000-0000-0000-0000-000000000002/77777777-7777-7777-7777-777777777777.webp');

insert into public.inquiries
  (id, property_id, agent_id, name, email, message, status)
values
  ('e0000000-0000-0000-0000-000000000001',
   'a0000000-0000-0000-0000-000000000001',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
   'Fake Existing Buyer', 'rls-check-existing@example.test',
   'Fake existing inquiry', 'new'),
  ('e0000000-0000-0000-0000-000000000002',
   'a0000000-0000-0000-0000-000000000005',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
   'Fake Archived Buyer', 'rls-check-archived@example.test',
   'Fake archived inquiry', 'new');

-- 1. Anon property visibility ------------------------------------------------

set local role anon;

select rls_check.expect(
  (select count(*) from public.properties where slug like 'rls-check-%') = 1,
  'anon sees exactly 1 of the fixture properties'
);

select rls_check.expect(
  (select count(*) from public.properties
    where id in ('d0000000-0000-0000-0000-000000000001',
                 'a0000000-0000-0000-0000-000000000002',
                 'a0000000-0000-0000-0000-000000000003',
                 'a0000000-0000-0000-0000-000000000004',
                 'a0000000-0000-0000-0000-000000000005')) = 0,
  'anon sees zero of the non-active fixture properties'
);

select rls_check.expect(
  (select count(*) from public.property_images
    where id in ('10000000-0000-0000-0000-000000000001',
                 '10000000-0000-0000-0000-000000000002',
                 '10000000-0000-0000-0000-000000000003',
                 '10000000-0000-0000-0000-000000000004',
                 '10000000-0000-0000-0000-000000000005',
                 '10000000-0000-0000-0000-000000000006')) = 1,
  'anon sees exactly the active fixture image'
);

select rls_check.expect(
  (select count(*) from public.property_images
    where property_id = 'd0000000-0000-0000-0000-000000000001') = 0,
  'anon sees zero draft-property images'
);

select rls_check.expect(
  (select count(*) from public.property_images
    where property_id = 'a0000000-0000-0000-0000-000000000002') = 0,
  'anon sees zero reserved-property images'
);

select rls_check.expect(
  (select count(*) from public.property_images
    where property_id = 'a0000000-0000-0000-0000-000000000003') = 0,
  'anon sees zero sold-property images'
);

select rls_check.expect(
  (select count(*) from public.property_images
    where property_id = 'a0000000-0000-0000-0000-000000000004') = 0,
  'anon sees zero rented-property images'
);

select rls_check.expect(
  (select count(*) from public.property_images
    where property_id = 'a0000000-0000-0000-0000-000000000005') = 0,
  'anon sees zero archived-property images'
);

-- 2. Anon cannot read inquiries or agents.user_id ----------------------------

select rls_check.expect_error(
  'select 1 from public.inquiries limit 1',
  'anon cannot SELECT inquiries'
);

select rls_check.expect_denied(
  'select user_id from public.agents limit 1',
  'anon cannot SELECT agents.user_id'
);

-- 3. Anon inquiry inserts are revoked (policy remains in place) --------------

select rls_check.expect_denied(
  $$insert into public.inquiries
      (property_id, agent_id, name, email, message, status)
    values
      ('a0000000-0000-0000-0000-000000000001',
       'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
       'Fake Valid Buyer', 'rls-check-buyer@example.test',
       'Fake valid inquiry', 'new')$$,
  'anon cannot insert an inquiry (INSERT revoked)'
);

reset role;
grant insert (property_id, agent_id, name, email, phone, message, status)
  on public.inquiries to anon;
set local role anon;

-- The inquiries_public_insert policy is authenticated-only after migration F
-- (20261219000006_submit_inquiry.sql), so anon has no INSERT policy even with
-- INSERT re-granted.
select rls_check.expect_denied(
  $$insert into public.inquiries
      (property_id, agent_id, name, email, message, status)
    values
      ('a0000000-0000-0000-0000-000000000001',
       'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
       'Fake Valid Buyer', 'rls-check-buyer-regranted@example.test',
       'Fake valid inquiry', 'new')$$,
  'anon cannot insert an inquiry even with INSERT re-granted (policy is authenticated-only)'
);

reset role;
revoke insert (property_id, agent_id, name, email, phone, message, status)
  on public.inquiries from anon;

select rls_check.expect(
  not exists(
    select 1 from public.inquiries
    where email = 'rls-check-buyer@example.test'
  ),
  'anon inquiry insert left no row'
);

select rls_check.expect(
  exists(
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'inquiries'
      and policyname = 'inquiries_public_insert'
      and roles::text[] = array['authenticated']::text[]
  ),
  'inquiries_public_insert policy is authenticated-only'
);

-- 4. Owner sees own drafts ---------------------------------------------------

set local role authenticated;
set local request.jwt.claims =
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select rls_check.expect(
  (select count(*) from public.properties where id = 'd0000000-0000-0000-0000-000000000001') = 1,
  'owner sees their own draft property'
);

select rls_check.expect(
  (select count(*) from public.properties where slug like 'rls-check-%') = 6,
  'owner sees all 6 fixture properties'
);

select rls_check.expect(
  (select count(*) from public.property_images
    where property_id = 'd0000000-0000-0000-0000-000000000001') = 1,
  'owner sees the draft property image'
);

select rls_check.expect(
  (select count(*) from public.inquiries
    where id = 'e0000000-0000-0000-0000-000000000001') = 1,
  'owner sees their own inquiry fixture'
);

select rls_check.expect_affected(
  $$insert into public.inquiries
      (property_id, agent_id, name, email, message, status)
    values
      ('a0000000-0000-0000-0000-000000000001',
       'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
       'Fake Owner Buyer', 'rls-check-owner-buyer@example.test',
       'Fake owner inquiry', 'new')$$,
  1,
  'owner can still insert an inquiry'
);

select rls_check.expect(
  (select count(*) from public.inquiries
    where email = 'rls-check-owner-buyer@example.test') = 1,
  'owner sees the inquiry they inserted'
);

set local request.jwt.claims =
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select rls_check.expect(
  (select count(*) from public.properties
    where id = 'd0000000-0000-0000-0000-000000000001') = 0,
  'a different authenticated user does not see the draft'
);

select rls_check.expect(
  (select count(*) from public.properties where slug like 'rls-check-%') = 0,
  'a non-owner authenticated user sees no public properties'
);

select rls_check.expect(
  (select count(*) from public.properties where latitude is not null) = 0,
  'a non-owner authenticated user cannot read property coordinates'
);

select rls_check.expect(
  (select count(*) from public.agents
    where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') = 0,
  'a non-owner authenticated user cannot read another agent row'
);

select rls_check.expect(
  (select count(*) from public.active_properties
    where id = 'a0000000-0000-0000-0000-000000000001') = 0,
  'a non-owner authenticated user sees no rows in active_properties'
);

select rls_check.expect(
  (select count(*) from public.property_images
    where id in ('10000000-0000-0000-0000-000000000002',
                 '10000000-0000-0000-0000-000000000007')) = 0,
  'a non-owner authenticated user cannot read property images'
);

select rls_check.expect(
  (select count(*) from public.inquiries where email like 'rls-check-%') = 0,
  'a different authenticated user does not see the owner inquiries'
);

-- 4b. Inactive agents are denied owner access -------------------------------

set local request.jwt.claims =
  '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

select rls_check.expect(
  (select count(*) from public.agents
    where id = 'cccccccc-cccc-cccc-cccc-cccccccccccc' and is_active = false) = 1,
  'inactive agent can read their own inactive row'
);

-- Inactive agent cannot read an active listing (policy: agent must be active)
select rls_check.expect(
  (select count(*) from public.properties
    where id = 'a0000000-0000-0000-0000-000000000001'
      and agent_id = 'cccccccc-cccc-cccc-cccc-cccccccccccc') = 0,
  'inactive agent cannot read an active property'
);

select rls_check.expect(
  (select count(*) from public.property_images
    where property_id = 'a0000000-0000-0000-0000-000000000001') = 0,
  'inactive agent cannot read active property images'
);

select rls_check.expect(
  (select public.current_agent_id()) is null,
  'current_agent_id returns null for an inactive agent'
);

select rls_check.expect(
  (select count(*) from public.properties
    where id = 'd0000000-0000-0000-0000-000000000002') = 0,
  'inactive agent cannot read their own property'
);

select rls_check.expect(
  (select count(*) from public.property_images
    where property_id = 'd0000000-0000-0000-0000-000000000002') = 0,
  'inactive agent cannot read their own property images'
);

select rls_check.expect(
  (select count(*) from public.inquiries
    where agent_id = 'cccccccc-cccc-cccc-cccc-cccccccccccc') = 0,
  'inactive agent cannot read their own inquiries'
);

select rls_check.expect_affected(
  $$update public.agents set bio = 'Inactive edit'
    where id = 'cccccccc-cccc-cccc-cccc-cccccccccccc'$$,
  0,
  'inactive agent cannot update their own agent row'
);

select rls_check.expect_denied(
  $$update public.agents set is_active = true
    where id = 'cccccccc-cccc-cccc-cccc-cccccccccccc'$$,
  'inactive agent cannot reactivate themselves'
);

select rls_check.expect_affected(
  $$update public.properties set title = 'Inactive edit'
    where id = 'd0000000-0000-0000-0000-000000000002'$$,
  0,
  'inactive agent cannot update their own property'
);

select rls_check.expect_affected(
  $$delete from public.properties
    where id = 'd0000000-0000-0000-0000-000000000002'$$,
  0,
  'inactive agent cannot delete their own draft property'
);

select rls_check.expect_error(
  $$insert into public.properties
      (agent_id, slug, title, listing_type, property_type, price)
    values
      ('cccccccc-cccc-cccc-cccc-cccccccccccc', 'rls-check-inactive-new',
       'Fake Inactive New', 'sale', 'house_and_lot', 1000000)$$,
  'inactive agent cannot insert a property'
);

select rls_check.expect(
  (select count(*) from storage.objects
    where bucket_id = 'property-images'
      and name like 'cccccccc-cccc-cccc-cccc-cccccccccccc/%') = 0,
  'inactive agent cannot read their own storage objects'
);

set local request.jwt.claims =
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

-- 5. Non-owner write access --------------------------------------------------

select rls_check.expect_affected(
  $$update public.properties set title = 'Hacked'
    where id = 'a0000000-0000-0000-0000-000000000001'$$,
  0,
  'non-owner cannot update another agent property'
);

select rls_check.expect_affected(
  $$delete from public.properties
    where id = 'a0000000-0000-0000-0000-000000000001'$$,
  0,
  'non-owner cannot delete another agent active property'
);

select rls_check.expect_affected(
  $$delete from public.properties
    where id = 'd0000000-0000-0000-0000-000000000001'$$,
  0,
  'non-owner cannot delete another agent draft property'
);

select rls_check.expect_affected(
  $$delete from public.properties
    where id = 'a0000000-0000-0000-0000-000000000005'$$,
  0,
  'non-owner cannot delete another agent archived property'
);

select rls_check.expect_error(
  $$insert into public.properties
      (agent_id, slug, title, listing_type, property_type, price)
    values
      ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rls-check-hacked',
       'Fake Hacked', 'sale', 'house_and_lot', 1000000)$$,
  'non-owner cannot insert a property for another agent'
);

select rls_check.expect_affected(
  $$update public.property_images set alt_text = 'Hacked'
    where id = '10000000-0000-0000-0000-000000000002'$$,
  0,
  'non-owner cannot update another agent property image'
);

select rls_check.expect_affected(
  $$delete from public.property_images
    where id = '10000000-0000-0000-0000-000000000002'$$,
  0,
  'non-owner cannot delete another agent property image'
);

select rls_check.expect_error(
  $$insert into public.property_images (property_id, storage_path)
    values
      ('d0000000-0000-0000-0000-000000000001',
       'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/d0000000-0000-0000-0000-000000000001/hacked.jpg')$$,
  'non-owner cannot insert an image for another agent property'
);

select rls_check.expect_error(
  $$delete from public.inquiries
    where id = 'e0000000-0000-0000-0000-000000000001'$$,
  'authenticated users cannot DELETE inquiries'
);

-- 6. Owner delete rules ------------------------------------------------------

set local request.jwt.claims =
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select rls_check.expect_affected(
  $$delete from public.properties
    where id = 'd0000000-0000-0000-0000-000000000001'$$,
  1,
  'owner can delete their own draft'
);

select rls_check.expect_affected(
  $$delete from public.properties
    where id = 'a0000000-0000-0000-0000-000000000001'$$,
  0,
  'owner cannot delete an active property'
);

select rls_check.expect_affected(
  $$delete from public.properties
    where id = 'a0000000-0000-0000-0000-000000000002'$$,
  0,
  'owner cannot delete a reserved property'
);

select rls_check.expect_affected(
  $$delete from public.properties
    where id = 'a0000000-0000-0000-0000-000000000003'$$,
  0,
  'owner cannot delete a sold property'
);

select rls_check.expect_affected(
  $$delete from public.properties
    where id = 'a0000000-0000-0000-0000-000000000004'$$,
  0,
  'owner cannot delete a rented property'
);

select rls_check.expect_affected(
  $$delete from public.properties
    where id = 'a0000000-0000-0000-0000-000000000005'$$,
  1,
  'owner can delete their own archived property'
);

select rls_check.expect(
  (select count(*) from public.property_images
    where property_id = 'd0000000-0000-0000-0000-000000000001') = 0,
  'deleting a draft property cascades its property_images rows'
);

select rls_check.expect(
  (select count(*) from public.property_images
    where property_id = 'a0000000-0000-0000-0000-000000000005') = 0,
  'deleting an archived property cascades its property_images rows'
);

select rls_check.expect(
  (select count(*) from public.inquiries
    where id = 'e0000000-0000-0000-0000-000000000002'
      and property_id is null
      and agent_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') = 1,
  'deleting an archived property keeps its inquiry and clears the listing link'
);

select rls_check.expect_affected(
  $$update public.inquiries set status = 'contacted'
    where id = 'e0000000-0000-0000-0000-000000000001'$$,
  1,
  'owner can update inquiries.status'
);

select rls_check.expect_error(
  $$update public.inquiries set name = 'Hacked'
    where id = 'e0000000-0000-0000-0000-000000000001'$$,
  'owner cannot update other inquiry columns'
);

select rls_check.expect_error(
  $$update public.agents set slug = 'rls-check-hacked'
    where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$$,
  'owner cannot update agents.slug'
);

select rls_check.expect_error(
  $$update public.agents set is_active = false
    where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$$,
  'owner cannot update agents.is_active'
);

select rls_check.expect_error(
  $$update public.agents set user_id = '22222222-2222-2222-2222-222222222222'
    where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$$,
  'owner cannot update agents.user_id'
);

select rls_check.expect_affected(
  $$update public.agents set bio = 'Fake bio'
    where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$$,
  1,
  'owner can update agents.bio'
);

-- 7. Ownership cannot be transferred -----------------------------------------

select rls_check.expect_error(
  $$update public.properties
    set agent_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
    where id = 'a0000000-0000-0000-0000-000000000002'$$,
  'owner cannot change a property agent_id'
);

reset role;

select rls_check.expect(
  (select agent_id from public.properties
    where id = 'a0000000-0000-0000-0000-000000000002')
    = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  'property ownership is unchanged after the rejected update'
);

-- 8. Price-period check ------------------------------------------------------

select rls_check.expect_error(
  $$insert into public.properties
      (agent_id, slug, title, listing_type, property_type, price)
    values
      ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rls-check-rent-no-period',
       'Fake Rent', 'rent', 'house_and_lot', 1000000)$$,
  'rent property without price_period is rejected'
);

select rls_check.expect_error(
  $$insert into public.properties
      (agent_id, slug, title, listing_type, property_type, price, price_period)
    values
      ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rls-check-sale-with-period',
       'Fake Sale', 'sale', 'house_and_lot', 1000000, 'monthly')$$,
  'sale property with a price_period is rejected'
);

-- 9. Phone / email format checks on agents -----------------------------------

-- Invalid phone rejected
select rls_check.expect_error(
  $$update public.agents set phone = 'not-a-phone' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$$,
  'invalid phone rejected'
);

-- Invalid email rejected
select rls_check.expect_error(
  $$update public.agents set email = 'bad email' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$$,
  'invalid email rejected'
);

-- Invalid messenger_username rejected
select rls_check.expect_error(
  $$update public.agents set messenger_username = 'invalid@name' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$$,
  'invalid messenger_username rejected'
);

-- 10. Storage: owner can insert own property images --------------------------

-- A draft property owned by the other agent, used in section 11 to prove the
-- property-ownership clause of the storage insert policy.
insert into public.properties
  (id, agent_id, slug, title, listing_type, property_type, status, price, city)
values
  ('c0000000-0000-0000-0000-000000000001',
   'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'rls-check-other-draft',
   'Fake Other Draft', 'sale', 'house_and_lot', 'draft', 1000000, 'Fake City');

set local role authenticated;
set local request.jwt.claims =
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

-- Valid path: owner agent id / owner property id / random uuid .webp
insert into storage.objects (bucket_id, name)
values (
  'property-images',
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/a0000000-0000-0000-0000-000000000001/99999999-9999-9999-9999-999999999999.webp'
);

select rls_check.expect_error(
  $$insert into storage.objects (bucket_id, name)
    values
      ('property-images',
       'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/a0000000-0000-0000-0000-000000000001/99999999-9999-9999-9999-999999999998.webp')$$,
  'owner cannot insert into another agent storage folder'
);

-- 11. Storage path rule: {agent_id}/{property_id}/{uuid}.webp only
select rls_check.expect_error(
  $$insert into storage.objects (bucket_id, name)
    values
      ('property-images',
       'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/a0000000-0000-0000-0000-000000000001/99999999-9999-9999-9999-999999999997.jpg')$$,
  '.jpg extension rejected'
);

select rls_check.expect_error(
  $$insert into storage.objects (bucket_id, name)
    values
      ('property-images',
       'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/a0000000-0000-0000-0000-000000000001/not-a-uuid.webp')$$,
  'non-uuid filename rejected'
);

select rls_check.expect_error(
  $$insert into storage.objects (bucket_id, name)
    values
      ('property-images',
       'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/c0000000-0000-0000-0000-000000000001/99999999-9999-9999-9999-999999999996.webp')$$,
  'property id owned by another agent rejected'
);

reset role;

select rls_check.expect(
  (select count(*) from storage.objects
    where bucket_id = 'property-images'
    and name = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/a0000000-0000-0000-0000-000000000001/99999999-9999-9999-9999-999999999999.webp') = 1,
  'owner storage insert from valid path confirmed (rolled back)'
);

-- 12. YouTube video ID format check ------------------------------------------

select rls_check.expect_error(
  $$update public.properties set youtube_video_id = 'invalid-id' where id = 'a0000000-0000-0000-0000-000000000001'$$,
  'invalid youtube_video_id rejected'
);

select rls_check.expect_affected(
  $$update public.properties set youtube_video_id = 'abcDEF12345' where id = 'a0000000-0000-0000-0000-000000000001'$$,
  1,
  'valid youtube_video_id update affects 1 row'
);

-- 13. Messenger username format check -----------------------------------------

select rls_check.expect_error(
  $$update public.agents set messenger_username = 'abcd' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$$,
  'messenger_username shorter than 5 rejected'
);

select rls_check.expect_affected(
  $$update public.agents set messenger_username = 'valid.name' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$$,
  1,
  'valid messenger_username update affects 1 row'
);

-- 14. Indexes exist ----------------------------------------------------------

select rls_check.expect(
  exists(select 1 from pg_indexes where indexname = 'idx_properties_area_name') = true,
  'index idx_properties_area_name exists'
);

select rls_check.expect(
  exists(select 1 from pg_indexes where indexname = 'idx_properties_amenities_gin') = true,
  'index idx_properties_amenities_gin exists'
);

select rls_check.expect(
  (select allowed_mime_types = array['image/webp']
    from storage.buckets where id = 'property-images'),
  'property-images bucket allows only image/webp'
);

select rls_check.expect(
  (select file_size_limit = 2097152
    from storage.buckets where id = 'property-images'),
  'property-images bucket file_size_limit is 2097152'
);

do $$
declare
  v_bucket_public boolean;
begin
  select public into v_bucket_public
  from storage.buckets
  where id = 'property-images';

  if v_bucket_public is null then
    raise exception 'FAIL: property-images bucket is missing';
  elsif v_bucket_public then
    raise notice 'PASS: pre-C2 stage (property-images bucket is public)';
  else
    raise notice 'PASS: post-C2 stage (property-images bucket is private)';
  end if;
end;
$$;

select rls_check.expect(
  not exists(
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'property_images_storage_update'
  ),
  'no property_images_storage_update policy on storage.objects'
);


-- 15. Storage owner read/delete rules ----------------------------------------

-- Another agent's object, created as that agent so the owner-read test has a
-- real row to be denied.
set local role authenticated;
set local request.jwt.claims =
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

insert into storage.objects (bucket_id, name)
values (
  'property-images',
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/c0000000-0000-0000-0000-000000000001/88888888-8888-8888-8888-888888888888.webp'
);

set local request.jwt.claims =
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select rls_check.expect(
  (select count(*) from storage.objects
    where bucket_id = 'property-images'
      and name like 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/%') = 1,
  'owner can SELECT own-folder storage objects'
);

select rls_check.expect(
  (select count(*) from storage.objects
    where bucket_id = 'property-images'
      and name like 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/%') = 0,
  'owner cannot SELECT another agent storage folder'
);

reset role;

-- Temporary active listing owned by the inactive agent, plus its object, to
-- prove the public-read policy requires an active agent as well as an active
-- listing.
insert into public.properties
  (id, agent_id, slug, title, listing_type, property_type, status, price, city, area_name)
values
  ('d0000000-0000-0000-0000-000000000003',
   'cccccccc-cccc-cccc-cccc-cccccccccccc', 'rls-check-inactive-active',
   'Fake Inactive Active', 'sale', 'house_and_lot', 'active', 1000000, 'Fake City', 'Fake Area');
insert into storage.objects (bucket_id, name) values
  ('property-images',
   'cccccccc-cccc-cccc-cccc-cccccccccccc/d0000000-0000-0000-0000-000000000003/66666666-6666-6666-6666-666666666666.webp'),
  ('property-images',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/d0000000-0000-0000-0000-000000000001/55555555-5555-5555-5555-555555555555.webp'),
  ('property-images',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/profile.webp'),
  ('property-images',
   'cccccccc-cccc-cccc-cccc-cccccccccccc/profile.webp'),
  ('property-images',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/unlisted.webp');

set local role anon;

select rls_check.expect(
  (select count(*) from storage.objects
    where bucket_id = 'property-images'
      and name = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/a0000000-0000-0000-0000-000000000001/99999999-9999-9999-9999-999999999999.webp') = 1,
  'anon can read the active listing object of an active agent'
);

select rls_check.expect(
  (select count(*) from storage.objects
    where bucket_id = 'property-images'
      and name = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/profile.webp') = 1,
  'anon can read the active agent profile photo'
);

select rls_check.expect(
  (select count(*) from storage.objects
    where bucket_id = 'property-images'
      and name = 'cccccccc-cccc-cccc-cccc-cccccccccccc/profile.webp') = 0,
  'anon cannot read an inactive agent profile photo'
);

select rls_check.expect(
  (select count(*) from storage.objects
    where bucket_id = 'property-images'
      and name = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/unlisted.webp') = 0,
  'anon cannot read an unlisted object in an active agent folder'
);

select rls_check.expect(
  (select count(*) from storage.objects
    where bucket_id = 'property-images'
      and name like 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/d0000000-0000-0000-0000-000000000001/%') = 0,
  'anon cannot read storage objects of a non-active listing'
);

select rls_check.expect(
  (select count(*) from storage.objects
    where bucket_id = 'property-images'
      and name like 'cccccccc-cccc-cccc-cccc-cccccccccccc/%') = 0,
  'anon cannot read storage objects of an inactive agent'
);

select rls_check.expect(
  (select count(*) from storage.objects
    where bucket_id = 'property-images'
      and name like 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/%') = 0,
  'anon cannot read storage objects of a non-active listing'
);

select rls_check.expect(
  (select count(*) from storage.objects where bucket_id = 'property-images') = 2,
  'anon sees only the active listing object and active agent profile photo'
);

reset role;

delete from public.properties where id = 'd0000000-0000-0000-0000-000000000003';

-- Direct DELETEs against storage.objects are blocked by Supabase. Real delete
-- behavior is verified through the Storage API in docs/phase-3b-testing.md
-- step 9; the policy definitions are asserted from the catalog here.
select rls_check.expect(
  exists(
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'property_images_storage_delete'
      and cmd = 'DELETE'
      and roles = array['authenticated']::name[]
      and qual like '%property-images%'
      and qual like '%current_agent_id%'
  ),
  'property_images_storage_delete exists for authenticated with bucket and owner checks'
);

select rls_check.expect(
  exists(
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'property_images_storage_select_own'
      and cmd = 'SELECT'
      and roles = array['authenticated']::name[]
      and qual like '%property-images%'
      and qual like '%current_agent_id%'
  ),
  'property_images_storage_select_own exists for authenticated with bucket and owner checks'
);

select rls_check.expect(
  exists(
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'property_images_storage_insert'
      and cmd = 'INSERT'
  ),
  'property_images_storage_insert exists on storage.objects'
);

select rls_check.expect(
  not exists(
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and cmd = 'UPDATE'
      and (qual like '%property-images%' or with_check like '%property-images%')
  ),
  'no UPDATE policy exists for the property-images bucket'
);

select rls_check.expect(
  exists(
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'property_images_storage_public_read'
      and cmd = 'SELECT'
      and roles = array['anon']::name[]
      and qual like '%property-images%'
      and qual like '%properties%'
      and qual like '%agents%'
  ),
  'property_images_storage_public_read exists for anon with listing and agent checks'
);

select rls_check.expect(
  not exists(
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and roles && array['public']::name[]
  ),
  'no storage.objects policy grants public'
);

select rls_check.expect(
  exists(
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'agent_photo_storage_public_read'
      and cmd = 'SELECT'
      and roles = array['anon']::name[]
      and qual like '%property-images%'
      and qual like '%photo_path%'
      and qual like '%objects.name%'
  ),
  'agent_photo_storage_public_read exists for anon with qualified photo_path check'
);

select rls_check.expect(
  not exists(
    select 1 from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and roles && array['anon']::name[]
      and policyname not in (
        'property_images_storage_public_read',
        'agent_photo_storage_public_read'
      )
  ),
  'only the listing and agent photo anon storage policies exist'
);

-- 16. Reorder RPC -------------------------------------------------------------

-- Two more images for the owner's active property. The existing image is
-- 10000000-0000-0000-0000-000000000002.
insert into public.property_images (id, property_id, storage_path, sort_order, is_cover)
values
  ('20000000-0000-0000-0000-000000000001',
   'a0000000-0000-0000-0000-000000000001',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/a0000000-0000-0000-0000-000000000001/20000000-0000-0000-0000-000000000001.webp',
   1, false),
  ('20000000-0000-0000-0000-000000000002',
   'a0000000-0000-0000-0000-000000000001',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/a0000000-0000-0000-0000-000000000001/20000000-0000-0000-0000-000000000002.webp',
   2, false);

select public.reorder_property_images(
  'a0000000-0000-0000-0000-000000000001',
  array[
    '20000000-0000-0000-0000-000000000002'::uuid,
    '10000000-0000-0000-0000-000000000002'::uuid,
    '20000000-0000-0000-0000-000000000001'::uuid
  ]
);

select rls_check.expect(
  (select count(*) from public.property_images
    where property_id = 'a0000000-0000-0000-0000-000000000001'
      and is_cover) = 1
  and (select sort_order from public.property_images
    where id = '20000000-0000-0000-0000-000000000002') = 0
  and (select is_cover from public.property_images
    where id = '20000000-0000-0000-0000-000000000002') = true
  and (select sort_order from public.property_images
    where id = '10000000-0000-0000-0000-000000000002') = 1
  and (select sort_order from public.property_images
    where id = '20000000-0000-0000-0000-000000000001') = 2,
  'reorder_property_images orders images and makes the first the cover'
);

set local request.jwt.claims =
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select rls_check.expect_error(
  $$select public.reorder_property_images(
      'a0000000-0000-0000-0000-000000000001',
      array[
        '20000000-0000-0000-0000-000000000002'::uuid,
        '10000000-0000-0000-0000-000000000002'::uuid,
        '20000000-0000-0000-0000-000000000001'::uuid
      ]
    )$$,
  'non-owner cannot reorder another agent property images'
);

set local request.jwt.claims =
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select rls_check.expect_error(
  $$select public.reorder_property_images(
      'a0000000-0000-0000-0000-000000000001',
      array[
        '20000000-0000-0000-0000-000000000002'::uuid,
        '10000000-0000-0000-0000-000000000002'::uuid
      ]
    )$$,
  'reorder rejects a missing image id'
);

select rls_check.expect_error(
  $$select public.reorder_property_images(
      'a0000000-0000-0000-0000-000000000001',
      array[
        '20000000-0000-0000-0000-000000000002'::uuid,
        '10000000-0000-0000-0000-000000000002'::uuid,
        '20000000-0000-0000-0000-000000000001'::uuid,
        '30000000-0000-0000-0000-000000000001'::uuid
      ]
    )$$,
  'reorder rejects an extra image id'
);

select rls_check.expect_error(
  $$select public.reorder_property_images(
      'a0000000-0000-0000-0000-000000000001',
      array[
        '20000000-0000-0000-0000-000000000002'::uuid,
        '20000000-0000-0000-0000-000000000002'::uuid,
        '10000000-0000-0000-0000-000000000002'::uuid,
        '20000000-0000-0000-0000-000000000001'::uuid
      ]
    )$$,
  'reorder rejects duplicate image ids'
);

set local role anon;

select rls_check.expect_error(
  $$select public.reorder_property_images(
      'a0000000-0000-0000-0000-000000000001',
      array['10000000-0000-0000-0000-000000000002'::uuid]
    )$$,
  'anon cannot execute reorder_property_images'
);

reset role;

-- 17. 20-photo limit ---------------------------------------------------------

set local role authenticated;
set local request.jwt.claims =
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

-- The property has 3 images after the reorder test; add 17 to reach 20.
insert into public.property_images (property_id, storage_path, sort_order)
select
  'a0000000-0000-0000-0000-000000000001',
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/a0000000-0000-0000-0000-000000000001/'
    || gen_random_uuid()::text || '.webp',
  10 + g
from generate_series(1, 17) as g;

select rls_check.expect(
  (select count(*) from public.property_images
    where property_id = 'a0000000-0000-0000-0000-000000000001') = 20,
  'the active property has exactly 20 photos before the limit test'
);

select rls_check.expect_error(
  $$insert into public.property_images (property_id, storage_path, sort_order)
    values (
      'a0000000-0000-0000-0000-000000000001',
      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/a0000000-0000-0000-0000-000000000001/21st.webp',
      99
    )$$,
  'the 21st photo is rejected'
);

reset role;

-- 18. Phase 3c publish rules -------------------------------------------------

select rls_check.expect(
  exists(
    select 1 from pg_constraint
    where conname = 'properties_active_complete_check'
      and conrelid = 'public.properties'::regclass
      and contype = 'c'
  ),
  'properties_active_complete_check exists'
);

-- Incomplete draft fixtures: one per rule violation.
insert into public.properties
  (id, agent_id, slug, title, listing_type, property_type, status, price,
   city, area_name)
values
  ('f0000000-0000-0000-0000-000000000001',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rls-check-3c-bad-title',
   '   ', 'sale', 'house_and_lot', 'draft', 1000000, 'Fake City', 'Fake Area'),
  ('f0000000-0000-0000-0000-000000000002',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rls-check-3c-null-city',
   'Fake Null City', 'sale', 'house_and_lot', 'draft', 1000000,
   null, 'Fake Area'),
  ('f0000000-0000-0000-0000-000000000003',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rls-check-3c-blank-city',
   'Fake Blank City', 'sale', 'house_and_lot', 'draft', 1000000,
   '   ', 'Fake Area'),
  ('f0000000-0000-0000-0000-000000000004',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rls-check-3c-null-area',
   'Fake Null Area', 'sale', 'house_and_lot', 'draft', 1000000,
   'Fake City', null),
  ('f0000000-0000-0000-0000-000000000005',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rls-check-3c-blank-area',
   'Fake Blank Area', 'sale', 'house_and_lot', 'draft', 1000000,
   'Fake City', '   '),
  ('f0000000-0000-0000-0000-000000000006',
   'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rls-check-3c-zero-price',
   'Fake Zero Price', 'sale', 'house_and_lot', 'draft', 0,
   'Fake City', 'Fake Area');

set local role authenticated;
set local request.jwt.claims =
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

-- Activating an incomplete draft is rejected for every rule.
select rls_check.expect_error(
  $$update public.properties set status = 'active'
    where id = 'f0000000-0000-0000-0000-000000000001'$$,
  'activate rejects blank title'
);
select rls_check.expect_error(
  $$update public.properties set status = 'active'
    where id = 'f0000000-0000-0000-0000-000000000002'$$,
  'activate rejects null city'
);
select rls_check.expect_error(
  $$update public.properties set status = 'active'
    where id = 'f0000000-0000-0000-0000-000000000003'$$,
  'activate rejects blank city'
);
select rls_check.expect_error(
  $$update public.properties set status = 'active'
    where id = 'f0000000-0000-0000-0000-000000000004'$$,
  'activate rejects null area_name'
);
select rls_check.expect_error(
  $$update public.properties set status = 'active'
    where id = 'f0000000-0000-0000-0000-000000000005'$$,
  'activate rejects blank area_name'
);
select rls_check.expect_error(
  $$update public.properties set status = 'active'
    where id = 'f0000000-0000-0000-0000-000000000006'$$,
  'activate rejects price = 0'
);
select rls_check.expect_error(
  $$update public.properties set status = 'active', price = null
    where id = 'f0000000-0000-0000-0000-000000000006'$$,
  'activate rejects null price'
);

-- Inserting an incomplete active listing is rejected for every rule.
select rls_check.expect_error(
  $$insert into public.properties
      (agent_id, slug, title, listing_type, property_type, status, price, city, area_name)
    values
      ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rls-check-3c-ins-bad-title',
       '   ', 'sale', 'house_and_lot', 'active', 1000000, 'Fake City', 'Fake Area')$$,
  'insert active rejects blank title'
);
select rls_check.expect_error(
  $$insert into public.properties
      (agent_id, slug, title, listing_type, property_type, status, price, city, area_name)
    values
      ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rls-check-3c-ins-null-city',
       'Fake Insert Null City', 'sale', 'house_and_lot', 'active', 1000000,
       null, 'Fake Area')$$,
  'insert active rejects null city'
);
select rls_check.expect_error(
  $$insert into public.properties
      (agent_id, slug, title, listing_type, property_type, status, price, city, area_name)
    values
      ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rls-check-3c-ins-blank-city',
       'Fake Insert Blank City', 'sale', 'house_and_lot', 'active', 1000000,
       '   ', 'Fake Area')$$,
  'insert active rejects blank city'
);
select rls_check.expect_error(
  $$insert into public.properties
      (agent_id, slug, title, listing_type, property_type, status, price, city, area_name)
    values
      ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rls-check-3c-ins-null-area',
       'Fake Insert Null Area', 'sale', 'house_and_lot', 'active', 1000000,
       'Fake City', null)$$,
  'insert active rejects null area_name'
);
select rls_check.expect_error(
  $$insert into public.properties
      (agent_id, slug, title, listing_type, property_type, status, price, city, area_name)
    values
      ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rls-check-3c-ins-blank-area',
       'Fake Insert Blank Area', 'sale', 'house_and_lot', 'active', 1000000,
       'Fake City', '   ')$$,
  'insert active rejects blank area_name'
);
select rls_check.expect_error(
  $$insert into public.properties
      (agent_id, slug, title, listing_type, property_type, status, price, city, area_name)
    values
      ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rls-check-3c-ins-zero-price',
       'Fake Insert Zero Price', 'sale', 'house_and_lot', 'active', 0,
       'Fake City', 'Fake Area')$$,
  'insert active rejects price = 0'
);
select rls_check.expect_error(
  $$insert into public.properties
      (agent_id, slug, title, listing_type, property_type, status, price, city, area_name)
    values
      ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rls-check-3c-ins-null-price',
       'Fake Insert Null Price', 'sale', 'house_and_lot', 'active', null,
       'Fake City', 'Fake Area')$$,
  'insert active rejects null price'
);

-- Incomplete non-active rows remain allowed.
select rls_check.expect_affected(
  $$insert into public.properties
      (agent_id, slug, title, listing_type, property_type, status, price, city, area_name)
    values
      ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rls-check-3c-incomplete-draft-ok',
       'Fake Incomplete Draft', 'sale', 'house_and_lot', 'draft', 0,
       null, null)$$,
  1,
  'incomplete draft insert is allowed'
);
select rls_check.expect_affected(
  $$update public.properties set title = 'Fake Incomplete Draft Updated'
    where slug = 'rls-check-3c-incomplete-draft-ok'$$,
  1,
  'incomplete draft update is allowed'
);

reset role;

-- 19. Phase 3c published_at trigger ------------------------------------------

select rls_check.expect(
  exists(
    select 1 from pg_trigger
    where tgname = 'properties_set_published_at'
      and tgrelid = 'public.properties'::regclass
      and not tgisinternal
  ),
  'properties_set_published_at trigger exists'
);

create temp table rls_check_published (
  id uuid primary key,
  published_at timestamptz
);
grant select, insert, update, delete on rls_check_published to authenticated;

set local role authenticated;
set local request.jwt.claims =
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

-- published_at lifecycle.
select rls_check.expect_affected(
  $$insert into public.properties
      (id, agent_id, slug, title, listing_type, property_type, status, price,
       city, area_name, published_at)
    values
      ('f0000000-0000-0000-0000-000000000007',
       'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rls-check-3c-lifecycle',
       'Fake Lifecycle', 'sale', 'house_and_lot', 'draft', 1000000,
       'Fake City', 'Fake Area', '2000-01-01T00:00:00Z'::timestamptz)$$,
  1,
  'owner inserts complete draft with fake published_at'
);
select rls_check.expect(
  (select published_at is null from public.properties
    where id = 'f0000000-0000-0000-0000-000000000007'),
  'draft INSERT forces published_at null'
);

select rls_check.expect_affected(
  $$update public.properties set status = 'active'
    where id = 'f0000000-0000-0000-0000-000000000007'$$,
  1,
  'owner activates complete draft'
);
select rls_check.expect(
  (select published_at is not null from public.properties
    where id = 'f0000000-0000-0000-0000-000000000007'),
  'first activation sets published_at'
);

reset role;
insert into rls_check_published (id, published_at)
select id, published_at from public.properties
where id = 'f0000000-0000-0000-0000-000000000007';

set local role authenticated;
set local request.jwt.claims =
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select rls_check.expect_affected(
  $$update public.properties set title = 'Fake Lifecycle Updated'
    where id = 'f0000000-0000-0000-0000-000000000007'$$,
  1,
  'owner edits active listing'
);
reset role;
select rls_check.expect(
  (select p.published_at = s.published_at
    from public.properties p
    join rls_check_published s on s.id = p.id
   where p.id = 'f0000000-0000-0000-0000-000000000007'),
  'published_at is unchanged by editing an active listing'
);

set local role authenticated;
set local request.jwt.claims =
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select rls_check.expect_affected(
  $$update public.properties set status = 'reserved'
    where id = 'f0000000-0000-0000-0000-000000000007'$$,
  1,
  'owner moves active listing to reserved'
);
reset role;
select rls_check.expect(
  (select p.published_at = s.published_at
    from public.properties p
    join rls_check_published s on s.id = p.id
   where p.id = 'f0000000-0000-0000-0000-000000000007'),
  'published_at is preserved active -> reserved'
);

set local role authenticated;
set local request.jwt.claims =
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select rls_check.expect_affected(
  $$update public.properties set status = 'active'
    where id = 'f0000000-0000-0000-0000-000000000007'$$,
  1,
  'owner moves reserved listing back to active'
);
reset role;
select rls_check.expect(
  (select p.published_at = s.published_at
    from public.properties p
    join rls_check_published s on s.id = p.id
   where p.id = 'f0000000-0000-0000-0000-000000000007'),
  'published_at is preserved reserved -> active'
);

set local role authenticated;
set local request.jwt.claims =
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select rls_check.expect_affected(
  $$update public.properties set status = 'archived'
    where id = 'f0000000-0000-0000-0000-000000000007'$$,
  1,
  'owner archives active listing'
);
reset role;
select rls_check.expect(
  (select p.published_at = s.published_at
    from public.properties p
    join rls_check_published s on s.id = p.id
   where p.id = 'f0000000-0000-0000-0000-000000000007'),
  'published_at is preserved active -> archived'
);

set local role authenticated;
set local request.jwt.claims =
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select rls_check.expect_affected(
  $$update public.properties set status = 'active'
    where id = 'f0000000-0000-0000-0000-000000000007'$$,
  1,
  'owner restores archived listing to active'
);
reset role;
select rls_check.expect(
  (select p.published_at = s.published_at
    from public.properties p
    join rls_check_published s on s.id = p.id
   where p.id = 'f0000000-0000-0000-0000-000000000007'),
  'published_at is preserved archived -> active'
);

-- Client cannot overwrite an existing published_at.
set local role authenticated;
set local request.jwt.claims =
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select rls_check.expect_affected(
  $$update public.properties set published_at = '1999-12-31T00:00:00Z'::timestamptz
    where id = 'f0000000-0000-0000-0000-000000000007'$$,
  1,
  'client overwrite attempt updates the row but trigger ignores value'
);
reset role;
select rls_check.expect(
  (select p.published_at = s.published_at
    from public.properties p
    join rls_check_published s on s.id = p.id
   where p.id = 'f0000000-0000-0000-0000-000000000007'),
  'client cannot overwrite published_at'
);

-- draft -> archived -> active sets published_at on first activation,
-- and a client cannot set published_at while still a draft.
set local role authenticated;
set local request.jwt.claims =
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select rls_check.expect_affected(
  $$insert into public.properties
      (id, agent_id, slug, title, listing_type, property_type, status, price,
       city, area_name)
    values
      ('f0000000-0000-0000-0000-000000000008',
       'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rls-check-3c-lifecycle2',
       'Fake Lifecycle Two', 'sale', 'house_and_lot', 'draft', 1000000,
       'Fake City', 'Fake Area')$$,
  1,
  'owner inserts second complete draft'
);
select rls_check.expect_affected(
  $$update public.properties set published_at = '2000-01-01T00:00:00Z'::timestamptz
    where id = 'f0000000-0000-0000-0000-000000000008'$$,
  1,
  'client published_at update on draft updates row'
);
select rls_check.expect(
  (select published_at is null from public.properties
    where id = 'f0000000-0000-0000-0000-000000000008'),
  'client cannot set published_at on a draft'
);
select rls_check.expect_affected(
  $$update public.properties set status = 'archived'
    where id = 'f0000000-0000-0000-0000-000000000008'$$,
  1,
  'owner archives draft'
);
select rls_check.expect(
  (select published_at is null from public.properties
    where id = 'f0000000-0000-0000-0000-000000000008'),
  'published_at stays null for never-active archived listing'
);
select rls_check.expect_affected(
  $$update public.properties set status = 'active'
    where id = 'f0000000-0000-0000-0000-000000000008'$$,
  1,
  'owner activates never-published archived listing'
);
select rls_check.expect(
  (select published_at is not null from public.properties
    where id = 'f0000000-0000-0000-0000-000000000008'),
  'draft -> archived -> active sets published_at on first activation'
);

-- Client cannot fake published_at when inserting an active listing.
select rls_check.expect_affected(
  $$insert into public.properties
      (id, agent_id, slug, title, listing_type, property_type, status, price,
       city, area_name, published_at)
    values
      ('f0000000-0000-0000-0000-000000000009',
       'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rls-check-3c-active-insert',
       'Fake Active Insert', 'sale', 'house_and_lot', 'active', 1000000,
       'Fake City', 'Fake Area', '2000-01-01T00:00:00Z'::timestamptz)$$,
  1,
  'owner inserts complete active listing with fake published_at'
);
select rls_check.expect(
  (select published_at is not null
      and published_at <> '2000-01-01T00:00:00Z'::timestamptz
    from public.properties
   where id = 'f0000000-0000-0000-0000-000000000009'),
  'active INSERT ignores client-supplied published_at'
);

reset role;

-- 20. Phase 0 public views, grants and property_condition --------------------

select rls_check.expect(
  exists(
    select 1
    from pg_extension e
    join pg_namespace n on n.oid = e.extnamespace
    where e.extname = 'pg_trgm'
      and n.nspname = 'extensions'
  ),
  'pg_trgm extension is installed in extensions schema'
);

select rls_check.expect(
  (select count(*)
    from pg_indexes
    where schemaname = 'public'
      and tablename = 'properties'
      and indexname in (
        'idx_properties_title_trgm',
        'idx_properties_city_trgm',
        'idx_properties_area_name_trgm'
      )
      and indexdef ilike '%using gin%'
      and indexdef ilike '%gin_trgm_ops%') = 3,
  'trigram GIN indexes exist on title, city and area_name'
);

select rls_check.expect(
  exists(
    select 1 from pg_constraint
    where conname = 'properties_property_condition_check'
      and conrelid = 'public.properties'::regclass
      and contype = 'c'
  ),
  'properties_property_condition_check exists'
);

select rls_check.expect(
  exists(
    select 1 from pg_indexes
    where schemaname = 'public'
      and tablename = 'properties'
      and indexname = 'idx_properties_location'
      and indexdef ilike '%(province, city, barangay)%'
  ),
  'location filter index exists on province, city, barangay'
);

set local role anon;

select rls_check.expect(
  (select 'security_invoker=true' = any(coalesce(reloptions, array[]::text[]))
    from pg_class where oid = 'public.active_properties'::regclass),
  'active_properties uses security_invoker=true'
);

select rls_check.expect(
  (select 'security_invoker=true' = any(coalesce(reloptions, array[]::text[]))
    from pg_class where oid = 'public.agent_contacts'::regclass),
  'agent_contacts uses security_invoker=true'
);

select rls_check.expect(
  (select string_agg(attname, ',' order by attnum)
    from pg_attribute
    where attrelid = 'public.active_properties'::regclass
      and attnum > 0
      and not attisdropped)
  = 'id,agent_id,slug,title,description,listing_type,property_type,price,'
    'price_period,bedrooms,bathrooms,parking_slots,floor_area_sqm,lot_area_sqm,'
    'province,city,barangay,area_name,amenities,is_featured,furnishing,'
    'youtube_video_id,published_at,cover_image_path,property_condition',
  'active_properties exposes exactly the intended columns'
);

select rls_check.expect(
  (select string_agg(attname, ',' order by attnum)
    from pg_attribute
    where attrelid = 'public.agent_contacts'::regclass
      and attnum > 0
      and not attisdropped)
  = 'id,full_name,phone,email,whatsapp,messenger_username,photo_path,facebook_url',
  'agent_contacts exposes exactly the intended columns'
);

select rls_check.expect(
  (select count(*) from public.active_properties
    where id = 'a0000000-0000-0000-0000-000000000001') = 1,
  'anon sees the active fixture property in active_properties'
);

select rls_check.expect(
  (select count(*) from public.active_properties
    where id in (
      'a0000000-0000-0000-0000-000000000002',
      'a0000000-0000-0000-0000-000000000003',
      'a0000000-0000-0000-0000-000000000004',
      'a0000000-0000-0000-0000-000000000005',
      'c0000000-0000-0000-0000-000000000001',
      'f0000000-0000-0000-0000-000000000001'
    )) = 0,
  'anon sees zero non-active fixture properties in active_properties'
);

select rls_check.expect(
  (select cover_image_path from public.active_properties
    where id = 'a0000000-0000-0000-0000-000000000001')
  = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/a0000000-0000-0000-0000-000000000001/20000000-0000-0000-0000-000000000002.webp',
  'active_properties returns the cover image path for the active fixture'
);

select rls_check.expect(
  not exists(
    select 1 from public.properties p
    where p.id not in (select id from public.active_properties)
  ),
  'anon sees no active base property missing from active_properties'
);

select rls_check.expect(
  (select count(*) from public.agent_contacts
    where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
      and full_name = 'Fake Owner Agent'
      and phone = '0000000000'
      and email = 'owner@example.test'
      and messenger_username = 'valid.name'
      and facebook_url = 'https://www.facebook.com/fake.owner.agent') = 1,
  'anon sees the active owner in agent_contacts with contact fields'
);

select rls_check.expect(
  (select count(*) from public.agent_contacts
    where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb') = 1,
  'anon sees the active other agent in agent_contacts'
);

select rls_check.expect(
  (select count(*) from public.agent_contacts
    where id = 'cccccccc-cccc-cccc-cccc-cccccccccccc') = 0,
  'anon does not see inactive agents in agent_contacts'
);

select rls_check.expect_denied(
  'select latitude from public.properties limit 1',
  'anon cannot SELECT properties.latitude from base table'
);

select rls_check.expect_denied(
  'select longitude from public.properties limit 1',
  'anon cannot SELECT properties.longitude from base table'
);

select rls_check.expect_denied(
  'select user_id from public.agents limit 1',
  'anon cannot SELECT agents.user_id from base table'
);

select rls_check.expect_denied(
  'select is_active from public.agents limit 1',
  'anon cannot SELECT agents.is_active from base table'
);

select rls_check.expect_denied(
  'select slug from public.agents limit 1',
  'anon cannot SELECT agents.slug from base table'
);

select rls_check.expect_denied(
  'select bio from public.agents limit 1',
  'anon cannot SELECT agents.bio from base table'
);

select rls_check.expect(
  (select count(*) from public.agents
    where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
      and facebook_url = 'https://www.facebook.com/fake.owner.agent') = 1,
  'anon can SELECT agents.facebook_url for active agents from base table'
);

select rls_check.expect(
  (select count(*) from public.agents
    where id = 'cccccccc-cccc-cccc-cccc-cccccccccccc'
      and facebook_url is not null) = 0,
  'anon cannot SELECT agents.facebook_url for inactive agents'
);

select rls_check.expect_denied(
  'select prc_license_no from public.agents limit 1',
  'anon cannot SELECT agents.prc_license_no from base table'
);

select rls_check.expect_denied(
  'select created_at from public.agents limit 1',
  'anon cannot SELECT agents.created_at from base table'
);

select rls_check.expect(
  (select count(*) from public.agents
    where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
      and full_name = 'Fake Owner Agent'
      and phone = '0000000000'
      and email = 'owner@example.test'
      and messenger_username = 'valid.name') = 1,
  'anon can still SELECT the allowed contact columns from base agents'
);

select rls_check.expect_error(
  'select user_id from public.agent_contacts limit 1',
  'agent_contacts view does not expose user_id'
);

select rls_check.expect_error(
  'select is_active from public.agent_contacts limit 1',
  'agent_contacts view does not expose is_active'
);

select rls_check.expect_error(
  'select latitude from public.active_properties limit 1',
  'active_properties view does not expose latitude'
);

select rls_check.expect_error(
  'select longitude from public.active_properties limit 1',
  'active_properties view does not expose longitude'
);

reset role;

select rls_check.expect(
  not exists(
    select 1
    from public.active_properties ap
    join public.properties p on p.id = ap.id
    where p.status <> 'active'
  ),
  'active_properties contains no non-active base rows'
);

-- Owner keeps coordinates and full admin access.
set local role authenticated;
set local request.jwt.claims =
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select rls_check.expect(
  (select latitude = 45.0 and longitude = -73.0
    from public.properties
    where id = 'a0000000-0000-0000-0000-000000000001'),
  'owner can still read latitude and longitude'
);

select rls_check.expect_affected(
  $$update public.properties
    set title = 'Fake Active Admin Edit'
    where id = 'a0000000-0000-0000-0000-000000000001'$$,
  1,
  'owner can still update properties through admin'
);

select rls_check.expect_affected(
  $$update public.properties
    set property_condition = 'brand_new'
    where id = 'a0000000-0000-0000-0000-000000000001'$$,
  1,
  'owner can set a valid property_condition'
);

select rls_check.expect(
  (select property_condition = 'brand_new' from public.active_properties
    where id = 'a0000000-0000-0000-0000-000000000001'),
  'active_properties exposes property_condition'
);

select rls_check.expect_error(
  $$update public.properties
    set property_condition = 'used'
    where id = 'a0000000-0000-0000-0000-000000000001'$$,
  'invalid property_condition is rejected'
);

select rls_check.expect_affected(
  $$update public.properties
    set property_condition = null
    where id = 'a0000000-0000-0000-0000-000000000001'$$,
  1,
  'property_condition is optional and accepts null'
);

reset role;

-- 21. Phase 0 public submit_inquiry RPC --------------------------------------

insert into public.inquiries
  (agent_id, name, email, message, status, created_at)
select
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
  'RPC Hourly Cap Fixture',
  'rpc-cap-' || g || '@example.test',
  'RPC hourly cap fixture',
  'new',
  pg_catalog.now()
from generate_series(1, 30) as g;

set local role anon;

do $block$
begin
  if current_setting('rls_check.f2_revoked', true)::boolean then
    perform rls_check.expect_denied(
      $$select public.submit_inquiry(
          'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
          null,
          'RPC Direct Anon',
          'rpc-direct-anon@example.test',
          null,
          'RPC direct anon message'
        )$$,
      'post-F2: anon cannot execute submit_inquiry directly'
    );
  else
    perform rls_check.expect(
      public.submit_inquiry(
        'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
        null,
        'RPC Pre-F2 Anon',
        'rpc-pre-f2-anon@example.test',
        '09000000099',
        'RPC pre-F2 anon message'
      ) is not null,
      'pre-F2: anon can still submit an inquiry directly'
    );
  end if;
end;
$block$;

select rls_check.expect_error(
  'select 1 from public.inquiries limit 1',
  'anon still cannot SELECT inquiries after RPC migration'
);

select rls_check.expect_denied(
  $$insert into public.inquiries
      (property_id, agent_id, name, email, message, status)
    values
      ('a0000000-0000-0000-0000-000000000001',
       'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
       'Fake Direct Buyer', 'rls-check-direct-buyer@example.test',
       'Fake direct inquiry', 'new')$$,
  'anon still cannot INSERT inquiries directly after RPC migration'
);

reset role;

set local role service_role;

select rls_check.expect(
  public.submit_inquiry(
    'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    'a0000000-0000-0000-0000-000000000001',
    'RPC With Property',
    'rpc-with-property@example.test',
    '09000000001',
    'RPC valid inquiry with property'
  ) is not null,
  'service_role can submit an inquiry with an active property'
);

select rls_check.expect(
  public.submit_inquiry(
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    null,
    'RPC Without Property',
    'rpc-without-property@example.test',
    null,
    'RPC valid inquiry without property'
  ) is not null,
  'service_role can submit an inquiry without a property'
);

select rls_check.expect_error_code(
  $$select public.submit_inquiry(
      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      null,
      '   ',
      'rpc-blank-name@example.test',
      null,
      'RPC blank name message'
    )$$,
  'MI001',
  'submit_inquiry rejects a blank name'
);

select rls_check.expect_error_code(
  $$select public.submit_inquiry(
      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      null,
      'RPC Long Message',
      'rpc-long-message@example.test',
      null,
      repeat('x', 2001)
    )$$,
  'MI002',
  'submit_inquiry rejects an overlong message'
);

select rls_check.expect_error_code(
  $$select public.submit_inquiry(
      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      null,
      'RPC No Contact',
      '   ',
      '   ',
      'RPC no contact message'
    )$$,
  'MI006',
  'submit_inquiry rejects a missing email and phone'
);

select rls_check.expect_error_code(
  $$select public.submit_inquiry(
      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      null,
      'RPC Bad Email',
      'not-an-email',
      null,
      'RPC bad email message'
    )$$,
  'MI004',
  'submit_inquiry rejects a bad email'
);

select rls_check.expect_error_code(
  $$select public.submit_inquiry(
      'cccccccc-cccc-cccc-cccc-cccccccccccc',
      null,
      'RPC Inactive Agent',
      'rpc-inactive-agent@example.test',
      null,
      'RPC inactive agent message'
    )$$,
  'MI010',
  'submit_inquiry rejects an inactive agent'
);

select rls_check.expect_error_code(
  $$select public.submit_inquiry(
      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      'a0000000-0000-0000-0000-000000000002',
      'RPC Reserved Property',
      'rpc-reserved-property@example.test',
      null,
      'RPC non-active property message'
    )$$,
  'MI008',
  'submit_inquiry rejects a non-active property'
);

select rls_check.expect_error_code(
  $$select public.submit_inquiry(
      'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
      'a0000000-0000-0000-0000-000000000001',
      'RPC Duplicate Email',
      'RPC-WITH-PROPERTY@example.test',
      '09000000002',
      'RPC duplicate email message'
    )$$,
  'MI011',
  'submit_inquiry rejects a duplicate email within 10 minutes'
);

select rls_check.expect_error_code(
  $$select public.submit_inquiry(
      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      null,
      'RPC Duplicate Phone',
      'rpc-duplicate-phone@example.test',
      '09000000001',
      'RPC duplicate phone message'
    )$$,
  'MI011',
  'submit_inquiry rejects a duplicate phone within 10 minutes'
);

select rls_check.expect_error_code(
  $$select public.submit_inquiry(
      'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
      null,
      'RPC Hourly Cap',
      'rpc-hourly-cap@example.test',
      null,
      'RPC hourly cap message'
    )$$,
  'MI013',
  'submit_inquiry rejects an agent over the hourly inquiry cap'
);

reset role;

set local role authenticated;
set local request.jwt.claims =
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select rls_check.expect(
  (select count(*) from public.inquiries
    where email = 'rpc-with-property@example.test'
      and property_id = 'a0000000-0000-0000-0000-000000000001'
      and agent_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
      and name = 'RPC With Property'
      and phone = '09000000001'
      and message = 'RPC valid inquiry with property'
      and status = 'new') = 1,
  'owner sees property RPC inquiry with property agent and new status'
);

select rls_check.expect(
  (select count(*) from public.inquiries
    where email = 'rpc-without-property@example.test'
      and property_id is null
      and agent_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
      and status = 'new') = 1,
  'owner sees no-property RPC inquiry with new status'
);

select rls_check.expect_affected(
  $$update public.inquiries set status = 'contacted'
    where email in (
      'rpc-with-property@example.test',
      'rpc-without-property@example.test'
    )$$,
  2,
  'owner can update status on RPC-created inquiries'
);

reset role;

-- 22. Inquiry rate-limit table and function --------------------------------

select rls_check.expect(
  (select relrowsecurity from pg_class
    where oid = 'public.inquiry_rate_limits'::regclass),
  'inquiry_rate_limits has RLS enabled'
);

select rls_check.expect(
  not exists(
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'inquiry_rate_limits'
  ),
  'inquiry_rate_limits has no RLS policies'
);

set local role anon;

select rls_check.expect_denied(
  'select count(*) from public.inquiry_rate_limits',
  'anon cannot read inquiry_rate_limits'
);

select rls_check.expect_denied(
  $$select public.consume_inquiry_rate_limit(repeat('a', 64), 2, 600)$$,
  'anon cannot call consume_inquiry_rate_limit'
);

reset role;

set local role authenticated;
set local request.jwt.claims =
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select rls_check.expect_denied(
  'select count(*) from public.inquiry_rate_limits',
  'authenticated cannot read inquiry_rate_limits'
);

select rls_check.expect_denied(
  $$select public.consume_inquiry_rate_limit(repeat('a', 64), 2, 600)$$,
  'authenticated cannot call consume_inquiry_rate_limit'
);

reset role;

insert into public.inquiry_rate_limits (ip_hash, window_start, request_count, updated_at)
values (repeat('b', 64), now() - interval '2 days', 1, now() - interval '2 days');

set local role service_role;

select rls_check.expect(
  public.consume_inquiry_rate_limit(repeat('a', 64), 2, 600),
  'service_role first rate-limit request is allowed'
);

select rls_check.expect(
  public.consume_inquiry_rate_limit(repeat('a', 64), 2, 600),
  'service_role second rate-limit request is allowed'
);

select rls_check.expect(
  not public.consume_inquiry_rate_limit(repeat('a', 64), 2, 600),
  'service_role third rate-limit request is blocked'
);

select rls_check.expect_denied(
  'select count(*) from public.inquiry_rate_limits',
  'service_role cannot read inquiry_rate_limits directly'
);

reset role;

select rls_check.expect(
  (select count(*) from public.inquiry_rate_limits
    where ip_hash = repeat('b', 64)) = 0,
  'consume_inquiry_rate_limit purges rows older than one day'
);

select rls_check.expect(
  has_function_privilege(
    'service_role',
    'public.submit_inquiry(uuid, uuid, text, text, text, text)',
    'execute'
  ),
  'service_role can execute submit_inquiry'
);

do $$
begin
  if current_setting('rls_check.f2_revoked', true)::boolean then
    raise notice 'PASS: post-F2 stage verified (anon execute revoked)';
  else
    raise notice 'PASS: pre-F2 stage verified (anon execute retained)';
  end if;
end;
$$;

rollback;
