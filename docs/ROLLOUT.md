# Rollout: review fixes A–F

This is the production rollout for `matea-dev` (project ref `fkhkhwylxjboshxztvrx`).
Apply the two held migrations (C2 and F2) only after the matching code/function
is deployed and verified.

**Do not run `npx supabase db push` before Step 10.** Six migrations are in the
branch, and a plain push would apply the held migrations early. Apply individual
files with `psql` or the SQL Editor as listed below, then record each one with
`supabase migration repair` so later CLI pushes do not re-run it.

## 0. Preconditions

- Confirm the linked project is `matea-dev`: `npx supabase projects list` shows
  `"name":"matea-dev"` with the ref `fkhkhwylxjboshxztvrx` and `"linked":true`
  (also `cat supabase/.temp/project-ref`). Never target another project.
- Confirm a current backup or PITR restore point exists. Note the restore point.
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
  Every assertion must print `PASS`; the script runs in a transaction and rolls
  back. `rls_check.sql` expects the final state, including held migrations C2/F2.
- Keep the DB connection string/password in a local shell variable or password
  manager, never in chat or the repo:
  ```bash
  export MATEA_DB_URL='postgresql://postgres:<db-password>@db.fkhkhwylxjboshxztvrx.supabase.co:5432/postgres'
  ```
  The examples below use `psql "$MATEA_DB_URL" -v ON_ERROR_STOP=1 -f <file>`.
  Running the same file in Dashboard → SQL Editor is equivalent. After each
  successful file, record the version:
  ```bash
  npx supabase migration repair --status applied <version> --remote=fkhkhwylxjboshxztvrx --yes
  ```
  The CLI may also ask for the project DB password or login interactively.
  (For example `20261222000001` for `20261222000001_active_agent_guard.sql`.)

## Secrets and dashboard settings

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
| `SITE_URL` | Production site origin, e.g. `https://your-production-domain`. The Edge Function also uses its hostname as the expected Turnstile hostname. |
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
   `SITE_URL` (or `TURNSTILE_EXPECTED_HOSTNAME`), so redirect alternate hosts
   such as `www` to that canonical hostname; otherwise verification fails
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
4. **Storage:** do not toggle `property-images` visibility manually. Step 8
   (migration 004) sets it private and verifies the result.

Local-only Turnstile test keys (never production):

- Site key always passing: `1x00000000000000000000AA`
- Secret key always passing: `1x0000000000000000000000000000000AA`
- Secret key always failing: `2x0000000000000000000000000000000AA`

The Edge Function treats the Cloudflare test secrets as hostname `example.com`
so local verification works with `SITE_URL=http://localhost:5173`. Vitest
provides these test values itself, so `npm test` does not depend on `.env`.

## Ordered rollout

### Step 1 — Apply migration A (`20261222000001_active_agent_guard.sql`)

This makes `current_agent_id()` return null for inactive agents, adds
self-read for agents, and requires active agents in `agents_owner_update`.

```bash
psql "$MATEA_DB_URL" -v ON_ERROR_STOP=1 \
  -f supabase/migrations/20261222000001_active_agent_guard.sql
npx supabase migration repair --status applied 20261222000001 --remote=fkhkhwylxjboshxztvrx --yes
```

Smoke checks:

- Active admin can still sign in and open the admin dashboard.
- Inactive agent (if one exists) sees **No access**; they cannot read/write
  properties, images, inquiries or storage, and cannot reactivate themselves.
- Catalog check:
  ```sql
  select pg_get_functiondef('public.current_agent_id()'::regprocedure) like '%is_active = true%' as guarded,
         (select count(*) from pg_policies where schemaname = 'public'
            and tablename = 'agents' and policyname = 'agents_owner_select') as self_read_policy;
  ```
  Expect `guarded = true` and `self_read_policy = 1`.

### Step 2 — Apply migration C1 (`20261222000003_image_signed_read_policies.sql`)

Adds the anon signed-read policy for active listings of active agents. The
bucket stays public in this step, so existing public URLs keep working until the
new frontend is live.

```bash
psql "$MATEA_DB_URL" -v ON_ERROR_STOP=1 \
  -f supabase/migrations/20261222000003_image_signed_read_policies.sql
npx supabase migration repair --status applied 20261222000003 --remote=fkhkhwylxjboshxztvrx --yes
```

Smoke checks:

- `select public from storage.buckets where id = 'property-images';` still
  returns `true`.
- A signed URL request for an active listing succeeds; the policy and tests
  cover inactive agents/listings on the local DB.

### Step 3 — Apply migration F1 (`20261222000005_inquiry_rate_limit.sql`)

Adds the private rate-limit table/function, grants `service_role` execute on
`submit_inquiry`, merges the duplicate phone/email throttle into `MI011`, and
**keeps** anon execute on `submit_inquiry` for the old frontend.

```bash
psql "$MATEA_DB_URL" -v ON_ERROR_STOP=1 \
  -f supabase/migrations/20261222000005_inquiry_rate_limit.sql
npx supabase migration repair --status applied 20261222000005 --remote=fkhkhwylxjboshxztvrx --yes
```

Smoke checks:

```sql
select has_function_privilege('service_role', 'public.submit_inquiry(uuid,uuid,text,text,text,text)', 'execute') as service_can_submit,
       has_function_privilege('anon', 'public.submit_inquiry(uuid,uuid,text,text,text,text)', 'execute') as anon_can_still_submit_directly,
       has_function_privilege('anon', 'public.consume_inquiry_rate_limit(text,integer,integer)', 'execute') as anon_can_limit;
```

Expect `service_can_submit = true`, `anon_can_still_submit_directly = true`,
`anon_can_limit = false`.

### Step 4 — Set secrets and deploy the `submit-inquiry` Edge Function

1. Set the secrets listed above, including `TURNSTILE_SECRET_KEY` and
   `INQUIRY_IP_HASH_SALT`.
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

### Step 5 — Deploy the frontend

Set `VITE_TURNSTILE_SITE_KEY` in Vercel, then build/deploy the commit containing
all A–F frontend code (public sessionless client, signed image URLs, pagination
fixes, type/error fixes, Turnstile inquiry form, privacy notice update).

Local build check before promoting: `npm run build`. Vercel deploy must succeed
and serve the new bundle.

### Step 6 — Smoke tests before held migrations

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
   `TURNSTILE_FAILED` for a missing/invalid token (Step 4 curl).
5. **Filter/page edge cases:** `?page=999` shows "No listings on this page."
   with a link to page 1 and the real total (no 10-page clamp).
   `?min_price=&bedrooms=` behaves like no filter.
6. **No `MI012`:** duplicated email or phone returns the generic `MI011` throttle
   message in the UI (only if you deliberately test throttling; otherwise rely
   on local `rls_check.sql`).

### Step 7 — Apply migration B (`20261222000002_public_read_anon_only.sql`)

This makes public SELECT policies anon-only, adds the owner image SELECT policy,
and asserts both public views stay `security_invoker`.

```bash
psql "$MATEA_DB_URL" -v ON_ERROR_STOP=1 \
  -f supabase/migrations/20261222000002_public_read_anon_only.sql
npx supabase migration repair --status applied 20261222000002 --remote=fkhkhwylxjboshxztvrx --yes
npx supabase db query "notify pgrst, 'reload schema';" \
  --remote=fkhkhwylxjboshxztvrx --yes
```

Smoke checks:

- Anonymous/incognito and signed-in admin public pages still load listings,
  images, cities and property details.
- Admin photos/preview still load own images; a different authenticated user
  cannot read another agent's properties, coordinates, images, or agent row.
- Public site still submits inquiries through Turnstile.

### Step 8 — Apply migration C2 (`20261222000004_private_image_bucket.sql`)

**Only after Step 6 signed-URL smoke tests pass.** This flips the bucket to
private and fails the migration if the update did not hit exactly one row or the
bucket is still public.

```bash
psql "$MATEA_DB_URL" -v ON_ERROR_STOP=1 \
  -f supabase/migrations/20261222000004_private_image_bucket.sql
npx supabase migration repair --status applied 20261222000004 --remote=fkhkhwylxjboshxztvrx --yes
```

Smoke checks:

- `select public from storage.buckets where id = 'property-images';` returns
  `false`.
- Public listing/detail images still load via new signed URLs; admin photos and
  preview still load. Reload before judging old tabs.
- An unsigned public URL
  `https://fkhkhwylxjboshxztvrx.supabase.co/storage/v1/object/public/property-images/<path>`
  no longer returns 200 (typically 400/404). A signed URL for an active listing
  returns 200; an owner signed URL works after login.
- Signed URLs are created with a 3600-second expiry (`createSignedUrl(path, 3600)`).

### Step 9 — Apply migration F2 (`20261222000006_revoke_anon_submit_inquiry.sql`)

**Only after Step 6 form/function smoke tests pass.** This revokes direct anon
execute on `submit_inquiry`; `service_role` keeps execute for the Edge Function.

```bash
psql "$MATEA_DB_URL" -v ON_ERROR_STOP=1 \
  -f supabase/migrations/20261222000006_revoke_anon_submit_inquiry.sql
npx supabase migration repair --status applied 20261222000006 --remote=fkhkhwylxjboshxztvrx --yes
```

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

### Step 10 — Final verification

Keep `supabase/tests/rls_check.sql` local-only: it creates fake auth/agent/listing
fixtures and is not needed against production.

1. `npx supabase migration list --remote=fkhkhwylxjboshxztvrx` shows all six new
   migrations applied once (`20261222000001`–`20261222000006`) and no pending
   migrations.
2. Run this read-only catalog check in the SQL Editor (or `psql`):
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

Roll back in reverse order of the steps actually applied. Before reverting the
frontend while old code relies on public URLs, direct RPC and authenticated
public reads, first restore F2 (anon execute), C2 (bucket public) and B (public
policies), then revert the Vercel deployment. After running the rollback SQL for
a migration, record the version as reverted:
`npx supabase migration repair --status reverted <version> --remote=fkhkhwylxjboshxztvrx --yes`.

1. **F2 (revoke):** restore direct anon RPC:
   ```sql
   grant execute on function public.submit_inquiry(uuid, uuid, text, text, text, text)
     to anon;
   ```
   Record `20261222000006` as reverted.
2. **C2 (private bucket):** restore public bucket:
   ```sql
   update storage.buckets set public = true where id = 'property-images';
   ```
   Record `20261222000004` as reverted.
3. **B (public reads):** run the rollback SQL block at the top of
   `20261222000002_public_read_anon_only.sql`: drop
   `property_images_owner_select`; restore `agents_public_select`,
   `properties_public_select`, and `property_images_public_select` to
   `to anon, authenticated` with their previous predicates. Leave signups
   disabled unless intentionally reopening registration. Record `20261222000002`
   as reverted.
4. **Frontend:** promote/roll back to the previous Vercel deployment.
5. **F1 + Edge Function:** delete the unused function if desired:
   `npx supabase functions delete submit-inquiry --remote=fkhkhwylxjboshxztvrx --yes`.
   To remove F1 completely, run its rollback SQL:
   ```sql
   drop function if exists public.consume_inquiry_rate_limit(text, integer, integer);
   drop table if exists public.inquiry_rate_limits;
   drop function if exists public.submit_inquiry(uuid, uuid, text, text, text, text);
   ```
   Then re-run the SQL in
   `supabase/migrations/20261219000006_submit_inquiry.sql` to restore the previous
   `submit_inquiry` definition and grants (it re-adds separate `MI011`/`MI012`).
   The old frontend also needs the old `mapInquiryError` messages then. Record
   `20261222000005` as reverted.
6. **C1:** drop the signed-read policy:
   ```sql
   drop policy if exists property_images_storage_public_read on storage.objects;
   ```
   Restore the bucket public first (C2 rollback) so old image URLs work. Record
   `20261222000003` as reverted.
7. **A:** run the rollback SQL block at the top of
   `20261222000001_active_agent_guard.sql`: drop `agents_owner_select`; recreate
   `agents_owner_update` with `using (user_id = auth.uid())` and
   `with check (user_id = auth.uid())`; restore `current_agent_id()` without the
   `is_active = true` filter. Note: this re-opens owner access for inactive
   agents, so roll back A only if leaving inactive accounts locked out blocks a
   real recovery. Record `20261222000001` as reverted.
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
  agents. While a previously cached old bundle is still open in a signed-in
  admin's browser, public pages may look empty until reload.
- **C:** Step 2 (C1) causes no visible change while the bucket stays public.
  After Step 5 the app requests signed URLs; after Step 8 (C2) unsigned public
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
- **F:** Step 3 (F1) keeps old forms working because anon execute remains and
  the legacy `MI012` duplicate-phone error collapses into generic `MI011`.
  Step 4 deploys the Turnstile + rate-limited Edge Function; Step 5 switches the
  form to it. If Turnstile is misconfigured or cannot verify, submissions fail
  closed with a friendly verification error—no inquiry row is created and no
  notification fires. Admin inbox and email notifications are unchanged because
  `submit_inquiry` still inserts the row that triggers the existing webhook.
  After Step 9 (F2), old cached bundles that call `submit_inquiry` directly get
  a generic failure until reloaded; the new bundle works. Rate limiting is
  10 submissions per 10 minutes per salted IP hash (plus existing per-email/
  phone and per-agent limits); only hashes are stored and rows older than one day
  are purged on each rate-limit check. `/privacy` documents Turnstile and
  IP-based rate limiting.
