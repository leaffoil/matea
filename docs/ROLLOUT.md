# Rollout: review fixes A–F

This is the production rollout for `matea-dev` (project ref `fkhkhwylxjboshxztvrx`).
Four migrations are ready in `supabase/migrations` and run before the frontend
deploy. Two later migrations are held in `supabase/held` and must not be moved
into `supabase/migrations` until their matching smoke tests pass:

- C1 (`20261222000003_image_signed_read_policies.sql`) — signed-read policy,
  bucket stays public.
- C2 (`supabase/held/20261222000004_private_image_bucket.sql`) — move back with
  a new, later timestamp at Step 6, after signed-URL smoke tests pass.
- F1 (`20261222000005_inquiry_rate_limit.sql`) — rate-limit table/function and
  merged `MI011`; keeps direct anon execute for the legacy form (before Turnstile).
- F2 (`supabase/held/20261222000006_revoke_anon_submit_inquiry.sql`) — move back
  with a new, later timestamp at Step 7, after the Edge Function and new form
  are live.

Normal `npx supabase db push` only sees files in `supabase/migrations`, so no
migration-history repair is needed. Always use a new timestamp that sorts after
all existing migrations when moving a held file back.

## 0. Preconditions (before merging to main)

- Back up the database outside the repository:
  ```bash
  mkdir -p ~/matea-backups && chmod 700 ~/matea-backups
  npx supabase db dump --remote=fkhkhwylxjboshxztvrx > ~/matea-backups/schema-$(date +%Y%m%d).sql
  npx supabase db dump --data-only --remote=fkhkhwylxjboshxztvrx > ~/matea-backups/data-$(date +%Y%m%d).sql
  ls -l ~/matea-backups
  ```
  Both files must be non-empty. The data dump holds personal information. Photo files in Storage are not included.
- Confirm the linked project is `matea-dev`: `npx supabase projects list` shows
  `"name":"matea-dev"` with the ref `fkhkhwylxjboshxztvrx` and `"linked":true`
  (also `cat supabase/.temp/project-ref`). Never target another project.
- Confirm `supabase/seed-local.sql` is **not** applied to `matea-dev`.
- Confirm the review-fix branch is built and green locally:
  ```bash
  npm run typecheck && npm run lint && npm test && npm run build
  ```
- Local database verification (optional but recommended):
  ```bash
  npx supabase start
  npx supabase db reset
  docker exec -i supabase_db_matea psql -U postgres -d postgres \
    -v ON_ERROR_STOP=1 -f - < supabase/tests/rls_check.sql
  ```
  `db reset` applies only the non-held migrations (A, B, C1, F1). Every
  assertion must print `PASS`; the script runs in a transaction and rolls back.
  It must print the `pre-C2` and `pre-F2` stage notices.

  To verify the post-held stage, apply the two held files to the local database,
  rerun the same test, then reset back to the normal local state:
  ```bash
  docker exec -i supabase_db_matea psql -U postgres -d postgres \
    -v ON_ERROR_STOP=1 -f - < supabase/held/20261222000004_private_image_bucket.sql
  docker exec -i supabase_db_matea psql -U postgres -d postgres \
    -v ON_ERROR_STOP=1 -f - < supabase/held/20261222000006_revoke_anon_submit_inquiry.sql
  docker exec -i supabase_db_matea psql -U postgres -d postgres \
    -v ON_ERROR_STOP=1 -f - < supabase/tests/rls_check.sql
  npx supabase db reset
  ```
  The second run must print the `post-C2` and `post-F2` stage notices with every
  assertion `PASS`.

## 1. Secrets and dashboard settings (before merging to main)

Do not paste secret values into chat, git, or shell history. Set them in the
Supabase Dashboard (Project Settings → Edge Functions → Secrets) or with a
local, gitignored env file and
`npx supabase secrets set --env-file <file> --remote=fkhkhwylxjboshxztvrx --yes`.
For the salt, generate a random value locally such as `openssl rand -hex 32` and
write it directly into the secret store or gitignored file; do not paste it into
chat.

Required Edge Function secrets:

| Name | Purpose |
| --- | --- |
| `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile secret key for the production widget. |
| `INQUIRY_IP_HASH_SALT` | Random server-side salt (at least 16 chars; use 32+ random bytes, e.g. `openssl rand -hex 32`) for IP hashes. Rotating it resets rate-limit buckets. |
| `SITE_URL` | Production site origin. Its hostname is the expected Turnstile hostname unless `TURNSTILE_EXPECTED_HOSTNAME` is set. |
| `WEBHOOK_SECRET` | Existing `notify-inquiry` webhook header secret (must match the Database Webhook header). |
| `RESEND_API_KEY` | Existing Resend API key for inquiry notifications. |
| `NOTIFY_FROM` | Existing verified Resend sender. |
| `NOTIFY_TO` | Existing notification recipient. |

`SITE_URL` and the four notification secrets above are already required by the
existing notification setup; confirm they are still present rather than replacing
them blindly.

Optional Edge Function secrets:

| Name | Purpose |
| --- | --- |
| `TURNSTILE_EXPECTED_HOSTNAME` | Override the expected Turnstile hostname if it differs from the `SITE_URL` hostname (for example `www` vs apex). |
| `RESEND_API_URL` | Override Resend API endpoint (tests/staging). |

Hosted functions receive `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from the
platform; do not create client `VITE_` versions of these or of the Turnstile
secret.

Client build variables (Vercel → Project Settings → Environment Variables):

- `VITE_SUPABASE_URL` (existing)
- `VITE_SUPABASE_ANON_KEY` (existing)
- `VITE_TURNSTILE_SITE_KEY` (new: Cloudflare Turnstile **site** key for the
  canonical production hostname)

Dashboard steps:

1. **Turnstile:** Cloudflare Dashboard → Turnstile → Add widget for the
   canonical production hostname served to users (for example `matea.ph`). Put
   the site key in Vercel as `VITE_TURNSTILE_SITE_KEY`; put the secret key in
   Supabase as `TURNSTILE_SECRET_KEY`. Never use Cloudflare test keys in
   production. The Edge Function verifies a single returned hostname matching
   `SITE_URL` (or `TURNSTILE_EXPECTED_HOSTNAME` if set), so redirect alternate
   hosts such as `www` to that canonical hostname; otherwise verification fails
   closed.
2. **Disable public signups:** Supabase Dashboard → Authentication → Sign In /
   Providers → User Signups (or Authentication → Settings) → turn **Allow new
   users to sign up** off. `supabase/config.jsonc` also has
   `enable_signup: false` for local resets. Existing admin accounts can still
   sign in.
3. **Notifications:** confirm the existing `notify-inquiry` Database Webhook is
   still enabled on `public.inquiries` for **Insert** events. No new webhook is
   needed; inquiries inserted by the `submit-inquiry` Edge Function still fire
   it.
4. **Storage:** do not toggle `property-images` visibility manually. The held
   C2 migration sets it private at Step 6 and verifies the result.

Local-only Turnstile test keys (never production):

- Site key always passing: `1x00000000000000000000AA`
- Secret key always passing: `1x0000000000000000000000000000000AA`
- Secret key always failing: `2x0000000000000000000000000000000AA`

Test secrets are refused unless `ALLOW_TURNSTILE_TEST_KEYS=true` is set.
**Never** set `ALLOW_TURNSTILE_TEST_KEYS=true` on `matea-dev`; it is for
local development only. Additionally, ensure no test Turnstile secret keys
appear in the Supabase secrets list for the production project. For local runs with test keys, set `TURNSTILE_EXPECTED_HOSTNAME=example.com` and `ALLOW_TURNSTILE_TEST_KEYS=true`. Vitest
provides these test values itself, so `npm test` does not depend on `.env`.

## 2. Apply the active migrations (before merging to main)

Apply A, B, C1 and F1 together. Confirm the dry run lists only those four
migrations and does not list the two held migrations:

```bash
npx supabase db push --dry-run --remote=fkhkhwylxjboshxztvrx
```

Expected versions: `20261222000001`, `20261222000002`, `20261222000003`,
`20261222000005`. Then apply and record them in migration history:

```bash
npx supabase db push --remote=fkhkhwylxjboshxztvrx --yes
```

The CLI may ask for project credentials or the database password interactively;
never pass the password on the command line or commit it. If the public REST
schema cache needs refreshing, run in Dashboard → SQL Editor:
`notify pgrst, 'reload schema';`
(or `npx supabase db query "notify pgrst, 'reload schema';" --remote=fkhkhwylxjboshxztvrx --yes`).

Smoke checks:

- Active admin can still sign in and open the admin dashboard.
- Inactive agent (if one exists) sees **No access**; they cannot read/write
  properties, images, inquiries or storage, and cannot reactivate themselves.
- Public listing pages are not live yet; they launch at Step 4.
- In Dashboard → SQL Editor (read-only check):
  ```sql
  select
    pg_get_functiondef('public.current_agent_id()'::regprocedure) like '%is_active = true%' as inactive_blocked,
    (select count(*) from pg_policies where schemaname = 'public'
       and tablename = 'agents' and policyname = 'agents_owner_select') as self_read_policy,
    (select count(*) from pg_policies where schemaname = 'storage'
       and tablename = 'objects'
       and policyname = 'property_images_storage_public_read') as signed_read_policy,
    (select public from storage.buckets where id = 'property-images') as bucket_public,
    has_function_privilege('service_role',
      'public.submit_inquiry(uuid,uuid,text,text,text,text)', 'execute') as service_can_submit,
    has_function_privilege('anon',
      'public.submit_inquiry(uuid,uuid,text,text,text,text)', 'execute') as anon_can_still_submit_directly,
    has_function_privilege('anon',
      'public.consume_inquiry_rate_limit(text,integer,integer)', 'execute') as anon_can_limit;
  ```
  Expect `inactive_blocked = true`, `self_read_policy = 1`,
  `signed_read_policy = 1`, `bucket_public = true`,
  `service_can_submit = true`, `anon_can_still_submit_directly = true`,
  `anon_can_limit = false`.

## 3. Deploy the `submit-inquiry` Edge Function (before merging to main)

1. Confirm the secrets from Section 1 are set, including
   `TURNSTILE_SECRET_KEY` and `INQUIRY_IP_HASH_SALT`.
2. Deploy:
   ```bash
   npx supabase functions deploy submit-inquiry --no-verify-jwt \
     --remote=fkhkhwylxjboshxztvrx --yes
   ```
3. Confirm secret names (values stay hidden):
   ```bash
   npx supabase secrets list --remote=fkhkhwylxjboshxztvrx
   ```
4. Function smoke test (no inquiry created):
   ```bash
   curl -s -i -X POST \
     "https://fkhkhwylxjboshxztvrx.supabase.co/functions/v1/submit-inquiry" \
     -H "apikey: <VITE_SUPABASE_ANON_KEY>" \
     -H 'Content-Type: application/json' -d '{}'
   ```
   Expect `403` with `{"error":"verification_failed","code":"TURNSTILE_FAILED"}`.
   Missing/invalid Turnstile verification, a non-200 siteverify response, a
   timeout, or a hostname mismatch all fail closed with this response. Check
   Edge Functions → `submit-inquiry` logs: no secrets or raw IPs are logged.
5. IP-hash stability (after frontend deploy): send requests to the Edge Function
   with a fresh, unused Turnstile token. Block the request in browser devtools,
   then copy as cURL. Send fake `x-real-ip`, `x-forwarded-for` and
   `cf-connecting-ip` headers (e.g. `8.8.8.8` vs `1.2.3.4`) while confirming
   that a fake value **cannot** create a new hash bucket — the stored `ip_hash`
   must stay the same across requests with the same `cf-connecting-ip`,
   proof that the stored hash derives only from `cf-connecting-ip` and the
   `INQUIRY_IP_HASH_SALT`. This check must happen after the frontend is deployed
   so a real Turnstile token is available.

## Pre-launch check (before merging to main)

- Listings and photos are real, with no test data.
- The privacy page is correct and up to date.
- No test inquiries remain in Admin → Inquiries.

## 4. Merge to main and deploy the frontend

**Merge gate:** do not merge to `main` until Sections 0–3 are complete — backup
confirmed, secrets and dashboard settings done, active migrations applied and
verified, and the `submit-inquiry` Edge Function deployed and smoke-tested.

Then merge the reviewed branch stack through `fix/review-findings` into `main`.
The Vercel production build must have `VITE_TURNSTILE_SITE_KEY` set before the
merge. Confirm the Vercel deployment succeeds and serves the new bundle
containing all A–F frontend code (public sessionless client, signed image URLs,
pagination fixes, type/error fixes, Turnstile inquiry form, privacy notice
update).

## 5. Smoke tests before held migrations

Run these against production with a real browser:

1. **Public pages:** `/properties` lists active listings; covers/thumbnails
   load from signed URLs (`/storage/v1/object/sign/property-images/...` with a
   token, not `/object/public/...`). Open a property detail page and move
   through the gallery; all images load. The privacy page mentions Cloudflare
   Turnstile and salted IP-hash rate limiting.
2. **Admin pages:** sign in as an active agent. Photos section thumbnails and
   `/admin/properties/<id>/preview` images load via owner signed URLs. The admin
   can still browse the public site while signed in (public requests use the
   sessionless anon client).
3. **Inquiry form:** open a listing, complete Turnstile, submit a real test
   inquiry with your own email/phone. Confirm the success message, a `new` row
   in Admin → Inquiries, and the notification email at `NOTIFY_TO`. Delete the
   test inquiry row afterward.
4. **Bad verification:** verify the `submit-inquiry` function returns
   `TURNSTILE_FAILED` for a missing/invalid token (Section 3 curl).
5. **Filter/page edge cases:** `?page=999` shows "No listings on this page."
   with a link to page 1 and the real total (no 10-page clamp).
   `?min_price=&bedrooms=` behaves like no filter.
6. **No `MI012`:** duplicated email or phone returns the generic `MI011` throttle
   message in the UI (only if you deliberately test throttling; otherwise rely
   on local `rls_check.sql`).

## 6. Apply held migration C2 (private bucket)

**Only after Section 5 signed-URL smoke tests pass.** Move the held file into
`supabase/migrations` with a new, later UTC timestamp (do not reuse
`20261222000004`) and push only that pending migration:

```bash
mv supabase/held/20261222000004_private_image_bucket.sql \
  "supabase/migrations/$(date -u +%Y%m%d%H%M%S)_private_image_bucket.sql"
npx supabase db push --dry-run --remote=fkhkhwylxjboshxztvrx
npx supabase db push --remote=fkhkhwylxjboshxztvrx --yes
```

The dry run must list exactly one pending migration — the newly renamed C2
file. Commit the renamed file to `main` after the push succeeds so the
repository matches remote migration history.

This flips the bucket to private and fails the migration if the update did not
hit exactly one row or the bucket is still public.

Smoke checks:

- In SQL Editor:
  `select public from storage.buckets where id = 'property-images';` returns
  `false`.
- Public listing/detail images still load via new signed URLs; admin photos and
  preview still load. Reload before judging old tabs.
- An unsigned public URL
  `https://fkhkhwylxjboshxztvrx.supabase.co/storage/v1/object/public/property-images/<path>`
  no longer returns 200 (typically 400/404). A signed URL for an active listing
  returns 200; an owner signed URL works after login.
- Signed URLs are created with a 3600-second expiry (`createSignedUrl(path, 3600)`).

## 7. Apply held migration F2 (revoke anon RPC)

**Only after Section 5 form/function smoke tests pass.** Move the held file into
`supabase/migrations` with a newer, later timestamp than C2 and push only that
pending migration:

```bash
mv supabase/held/20261222000006_revoke_anon_submit_inquiry.sql \
  "supabase/migrations/$(date -u +%Y%m%d%H%M%S)_revoke_anon_submit_inquiry.sql"
npx supabase db push --dry-run --remote=fkhkhwylxjboshxztvrx
npx supabase db push --remote=fkhkhwylxjboshxztvrx --yes
```

The dry run must list exactly one pending migration — the newly renamed F2
file. Commit the renamed file to `main` after the push succeeds.

This revokes direct anon execute on `submit_inquiry`; `service_role` keeps
execute for the Edge Function.

Smoke checks:

- Direct anon RPC is denied:
  ```bash
  curl -s -i -X POST \
    "https://fkhkhwylxjboshxztvrx.supabase.co/rest/v1/rpc/submit_inquiry" \
    -H "apikey: <VITE_SUPABASE_ANON_KEY>" \
    -H "Authorization: Bearer <VITE_SUPABASE_ANON_KEY>" \
    -H 'Content-Type: application/json' \
    -d '{"p_agent_id":"00000000-0000-0000-0000-000000000000","p_property_id":null,"p_name":"x","p_email":"x@example.test","p_phone":"","p_message":"x"}'
  ```
  Expect HTTP 401/403 / permission denied (not `MI010` or a validation error).
- Submit one more real test inquiry through the public form; confirm success,
  admin inbox row, and notification email; delete the test row.
- Check rate-limit rows contain only 64-char hex `ip_hash`, never raw IPs:
  ```sql
  select count(*) from public.inquiry_rate_limits where ip_hash !~ '^[0-9a-f]{64}$';
  ```
  Expect `0`.

## 8. Final verification

Keep `supabase/tests/rls_check.sql` local-only: it creates fake auth/agent/listing
fixtures and is not needed against production.

1. `npx supabase migration list --remote=fkhkhwylxjboshxztvrx` shows the four
   active versions (`20261222000001`, `20261222000002`, `20261222000003`,
   `20261222000005`) and the two later renamed C2/F2 versions applied, with no
   pending migrations. The original held versions `20261222000004` and
   `20261222000006` must not appear as applied.
2. Run this read-only catalog check in the SQL Editor:
   ```sql
   select
     (select public from storage.buckets where id = 'property-images') as bucket_public,
     (select count(*) from pg_policies where schemaname = 'public'
        and tablename = 'agents' and policyname = 'agents_owner_select') as owner_self_read,
     (select count(*) from pg_policies where schemaname = 'storage'
        and tablename = 'objects'
        and policyname = 'property_images_storage_public_read') as signed_read_policy,
     has_function_privilege('service_role',
       'public.submit_inquiry(uuid,uuid,text,text,text,text)', 'execute') as service_can_submit,
     has_function_privilege('anon',
       'public.submit_inquiry(uuid,uuid,text,text,text,text)', 'execute') as anon_can_submit,
     has_function_privilege('anon',
       'public.consume_inquiry_rate_limit(text,integer,integer)', 'execute') as anon_can_limit;
   ```
   Expect `bucket_public = false`, `owner_self_read = 1`,
   `signed_read_policy = 1`, `service_can_submit = true`,
   `anon_can_submit = false`, `anon_can_limit = false`.
3. Confirm secret names via
   `npx supabase secrets list --remote=fkhkhwylxjboshxztvrx`; confirm Vercel has
   `VITE_TURNSTILE_SITE_KEY`; confirm Dashboard signups are disabled.
4. Confirm no local seed rows were added: `select count(*) from public.agents
   where slug in ('local-seed-active-agent', 'local-seed-inactive-agent')
      or email in ('active-agent@example.test', 'inactive-agent@example.test');`
   should be `0`.
5. Check Edge Functions → `submit-inquiry` and `notify-inquiry` logs for errors,
   and confirm the `submit-inquiry` function shows `verify_jwt = false`.

## Rollbacks

Roll back in reverse order of the steps actually applied. Do not delete rows
from `supabase_migrations` or use `migration repair`; if a rollback must be
permanent, add a new forward migration with a later timestamp to `main`.
Before reverting the frontend while old code relies on public URLs, direct RPC
and authenticated public reads, first restore F2 (anon execute), C2 (bucket
public) and B (public policies), then revert the Vercel deployment.

1. **F2 (revoke), if Step 7 was applied:** restore direct anon RPC:
   ```sql
   grant execute on function public.submit_inquiry(uuid, uuid, text, text, text, text)
     to anon;
   ```
2. **C2 (private bucket), if Step 6 was applied:** restore a public bucket:
   ```sql
   update storage.buckets set public = true where id = 'property-images';
   ```
3. **B (public reads):** run the rollback SQL block at the top of
   `20261222000002_public_read_anon_only.sql`: drop
   `property_images_owner_select`; restore `agents_public_select`,
   `properties_public_select`, and `property_images_public_select` to
   `to anon, authenticated` with their previous predicates. Leave signups
   disabled unless intentionally reopening registration.
4. **Frontend:** promote/roll back to the previous Vercel deployment.
5. **F1 + Edge Function** (only after the frontend is rolled back):
   delete the function with
   `npx supabase functions delete submit-inquiry --remote=fkhkhwylxjboshxztvrx --yes`,
   then run:
   ```sql
   drop function if exists public.consume_inquiry_rate_limit(text, integer, integer);
   drop table if exists public.inquiry_rate_limits;
   ```
   Keep `submit_inquiry`; never drop it. To restore separate `MI011`/`MI012`
   errors, re-run only its function and grant statements from
   `supabase/migrations/20261219000006_submit_inquiry.sql`, using
   `create or replace function`.
6. **C1:** drop the signed-read policy:
   ```sql
   drop policy if exists property_images_storage_public_read on storage.objects;
   ```
   Restore the bucket public first (C2 rollback) so old image URLs work.
7. **A:** run the rollback SQL block at the top of
   `20261222000001_active_agent_guard.sql`: drop `agents_owner_select`; recreate
   `agents_owner_update` with `using (user_id = auth.uid())` and
   `with check (user_id = auth.uid())`; restore `current_agent_id()` without the
   `is_active = true` filter. Note: this re-opens owner access for inactive
   agents, so roll back A only if leaving inactive accounts locked out blocks a
   real recovery.
8. **Secrets/env:** remove `TURNSTILE_SECRET_KEY`, `INQUIRY_IP_HASH_SALT`, and
   optional overrides from Supabase if F is fully retired; remove
   `VITE_TURNSTILE_SITE_KEY` from Vercel only after reverting the frontend
   build.

## Live-admin and user impact

- **A:** active admins see no change. Inactive agents lose admin/owner access
  immediately (intended) and see **No access**; they can read only their own
  agent row so the app can show that state.
- **B:** public pages always use the sessionless anon client. Signed-in admins
  still browse public pages and can read own admin data. Non-owner
  authenticated users no longer see public listings, coordinates, images, or
  agents. Because B is applied before the merge, signed-in admins may see
  empty public pages during the short pre-merge window; after
  the new frontend deploys, reload any previously cached old bundle.
- **C:** Step 2 (C1) causes no visible change while the bucket stays public.
  After Step 4 the app requests signed URLs; after Step 6 (C2) unsigned public
  URLs stop working for new requests. Old cached bundles/tabs that still build
  public URLs show broken images until reload. Previously fetched objects may
  remain in browser/CDN caches until their cache lifetime ends; setting the
  bucket private prevents new unsigned fetches. Signed URLs expire after one
  hour; the client caches them for 55 minutes. Admin photo/preview thumbnails
  now use authenticated owner signed URLs and require an active agent login.
- **D:** pagination beyond page 10 now works; past-last pages show an empty state
  with the real total and a page-1 link; blank numeric filters are omitted.
  Admin views are unaffected.
- **E:** error mapping and public row typing are internal; no admin/user
  workflow changes. Tests run without a developer `.env`.
- **F:** Step 2 (F1) keeps old forms working because anon execute remains and
  the legacy `MI012` duplicate-phone error collapses into generic `MI011`.
  Step 3 deploys the Turnstile + rate-limited Edge Function; Step 4 switches the
  form to it. If Turnstile is misconfigured or cannot verify, submissions fail
  closed with a friendly verification error—no inquiry row is created and no
  notification fires. Admin inbox and email notifications are unchanged because
  `submit_inquiry` still inserts the row that triggers the existing webhook.
  After Step 7 (F2), cached bundles that call `submit_inquiry` directly get
  a generic failure until reloaded; the new bundle works. Rate limiting is
  10 submissions per 10 minutes per salted IP hash (plus existing per-email/
  phone and per-agent limits); only hashes are stored and rows older than one
  day are purged on each rate-limit check. `/privacy` documents Turnstile and
  IP-based rate limiting.
