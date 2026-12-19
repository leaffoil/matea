# Phase 3c manual testing: statuses and publishing

Use a dev admin account whose `agents` row has `is_active = true`. Load the public
Supabase values into your shell; keep admin credentials and tokens out of the repo:

```sh
set -a
source .env
set +a
```

## Automated REST check

Run the status/publish check with the publishable key and an owner sign-in. It
prints PASS/FAIL lines plus the real response bodies, never prints credentials or
tokens, and deletes its test property in `finally`:

```sh
MATEA_ADMIN_EMAIL='<owner email>' MATEA_ADMIN_PASSWORD='<owner password>' \
  node scripts/verify-status-publish.mjs
```

It covers:

1. Create an incomplete draft (`price = 0`, null `city`/`area_name`) with
   `published_at` null.
2. Try to PATCH the draft to `active`; the request fails with HTTP 400 and
   SQLSTATE `23514` constraint `properties_active_complete_check`, and the row
   stays `draft`.
3. Complete the draft and activate it; the database trigger sets `published_at`.
4. Edit the active listing; `published_at` is unchanged.
5. Archive the listing; `published_at` is unchanged and the anon API query
   returns `[]`.
6. Restore the archived listing to `active`; `published_at` is unchanged.
7. Clean up by setting the property back to `draft` and deleting it.

## Admin checklist

1. **Publish warnings and completeness**
   - Open `/admin/properties/new` or an existing draft edit page.
   - Set Status to `Active` with blank Title, missing City or Subdivision/area
     name, or Price `0`. Confirm the Zod validation messages still appear and the
     form refuses to save.
   - Save an incomplete draft (Status `Draft`, price `0`, missing location
     fields). Confirm it saves.
   - Try to activate that draft from the form or via the REST check. Confirm it
     is rejected and remains `draft`.
   - Complete the required fields, set Status `Active`, and save. Confirm the
     row's `published_at` is now set.
2. **`published_at` stays put**
   - Edit the active listing (change its title) and save. Confirm `published_at`
     did not change.
   - Archive it and restore it. Confirm `published_at` did not change.
   - Check that the client no longer sends `published_at` in create/update
     payloads; the database owns the field.
3. **Owner-only preview**
   - Open `/admin/properties/<id>/preview` as the owning agent while the listing
     is not `active`. Confirm the page renders the listing and shows the
     `Preview, not public` banner.
   - Activate the listing and open the preview again. Confirm the banner is gone.
   - Log out and open the same preview URL. Confirm the page shows the same
     generic `Property not found` state and no listing data.
   - Sign in as a different active agent and open the preview URL. Confirm the
     same `Property not found` state and no listing data.
   - Open `/admin/properties/00000000-0000-0000-0000-000000000000/preview`.
     Confirm the same `Property not found` state.
   - Preview photos use the existing public image URLs (`getPublicImageUrl`);
     loading them does not add a private image endpoint.
4. **Archive and restore actions**
   - On an existing property edit page, click `Archive`. Confirm the status
     becomes `Archived` and the action area changes to `Restore to active` and
     `Restore to draft`.
   - Click `Restore to draft` and confirm the status becomes `Draft`.
   - Click `Restore to active` on another archived listing; if it is incomplete,
     the database constraint rejects it and the page shows the generic status
     error, leaving the listing archived with valid data untouched.
   - Confirm all other transitions are still available in the Status dropdown,
     `maybePublishWarning` still appears in the form, and there is no hard-delete
     UI for properties.
5. **Public visibility**
   - Query the anon REST API for draft, reserved, sold, rented, and archived
     property IDs (`/rest/v1/properties?id=eq.<id>&select=id,status`). Confirm
     each returns `[]`; only `active` rows are visible.
   - Run `node scripts/verify-status-publish.mjs` (above) for the same checks
     against the real API.

## Known direct-URL and CDN behavior

- The `property-images` Storage bucket is public. Anon calls to the database API
  do not return rows or image rows for non-active listings, but a direct public
  Storage URL (`/storage/v1/object/public/property-images/<path>`) still serves
  the object if someone already knows the path. Archiving or restoring does not
  change file-level access; treat CDN caching on archive/restore as out of scope
  for Phase 3c.
- Deleted/archived media can remain readable at its exact URL until the CDN cache
  expires; cache-busting with a query string returns the current origin response.
  Do not rely on archive to revoke an already-shared direct media URL.
- Existing storage behavior checks remain in `docs/phase-3b-testing.md`.
