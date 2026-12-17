# Phase 3a manual testing

Use your dev Supabase project (the app reads `VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY` from `.env`). Log in manually in the browser; never put
an admin password, publishable key, or auth token in the repo.

Prerequisite: you are signed in as an agent whose `agents` row has
`is_active = true`.

## Admin property checklist

1. **Create a sale listing as draft**
   - Open `/admin/properties/new`.
   - Fill Title, choose Listing type `For sale`, a Property type, Price, City,
     and Subdivision or area name. Leave Status as `Draft`.
   - Confirm the Price period field is hidden (sale listings never show it).
   - Save. You land on `/admin/properties` and the new listing appears with a
     `Draft` badge and a generated slug like `my-listing-a1b2`.
   - Confirm it is not on the public site.

2. **Create a rental (period required)**
   - Open `/admin/properties/new`, choose Listing type `For rent`.
   - Confirm a Price period field appears. Try saving without choosing one; the
     form shows a validation error and does not save.
   - Choose a period (for example `Monthly`), fill the required fields, save.
   - Confirm the list page shows the price as `₱… / month` (or `/ quarter` /
     `/ year` for the other periods).

3. **Try invalid combinations**
   - Set Status to `Active` with an empty City, empty Subdivision or area name,
     or Price `0`; confirm the form refuses to save with a message.
   - Enter Latitude only, or Longitude only; confirm it refuses to save.
   - Enter coordinates outside the Philippines (for example latitude `30`,
     longitude `121`); confirm the message
     "That pin is outside the Philippines. Check that latitude and longitude are not swapped."
   - Enter a house or lot number in Subdivision or area name or Description
     (for example `Blk 12`); confirm a yellow non-blocking location warning
     appears but saving is still allowed.
   - Enter a bad YouTube link; confirm a validation error. Enter a full YouTube
     link or an 11-character ID; confirm it saves and the ID is stored.
   - Try a negative price or negative area; confirm it is rejected.
   - Try a title longer than 120 characters or a description longer than 5000
     characters; confirm it is rejected.

4. **Edit keeps the slug**
   - Click Edit on a listing, change its Title, and save.
   - Confirm you return to `/admin/properties`, the new title is shown, and the
     slug (visible in the URL/slug field or via the database/REST query below)
     did not change.
   - Confirm the original `agent_id` did not change.

5. **Publishing sets `published_at` once**
   - Edit a draft listing, set Status to `Active`, and save.
   - Confirm `published_at` is now set. Change the title and save again; confirm
     `published_at` did not move to a new timestamp.

6. **Filter by status**
   - Use the Status dropdown on `/admin/properties`: `All, Draft, Active,
Reserved, Sold, Rented, Archived`.
   - Confirm the URL updates to `?status=…` and the list shows only that status.
   - Confirm the note "Only Active listings appear on the public site." is
     visible.
   - Narrow the window to mobile width; confirm the table becomes cards.

7. **Edit a missing or unauthorized listing**
   - Open `/admin/properties/00000000-0000-0000-0000-000000000000/edit`.
   - Confirm you see "Property not found" with a link back to the list (not a
     crash or another agent's data).
   - Go offline and open an edit page; confirm the error state with Retry.

8. **Save error handling**
   - Disconnect the network and try to save; confirm the form shows
     "Couldn't save. Check your connection and try again." and the console does
     not log error objects, form data, or session details.

## Anonymous REST API privacy check

Run these from your terminal (or the browser address bar for GETs). Replace
`<SUPABASE_URL>` and `<SUPABASE_PUBLISHABLE_KEY>` locally; never commit real
values.

```bash
curl -s \
  -H "apikey: <SUPABASE_PUBLISHABLE_KEY>" \
  -H "Authorization: Bearer <SUPABASE_PUBLISHABLE_KEY>" \
  "<SUPABASE_URL>/rest/v1/properties?select=id,title,status"
```

- While every listing is `draft`, this returns `[]`.
- After publishing one listing (Status `active`), this returns only the active
  listings and no draft/other listings.
- Response must never include `agent_id`, internal phone numbers, or house/lot
  numbers.

```bash
curl -s \
  -H "apikey: <SUPABASE_PUBLISHABLE_KEY>" \
  -H "Authorization: Bearer <SUPABASE_PUBLISHABLE_KEY>" \
  "<SUPABASE_URL>/rest/v1/agents?select=id,user_id"
```

- This must return a permission error (RLS denies anonymous access to `agents`);
  it must not return agent rows or `user_id` values.

## Build check

- Admin code stays in its own lazy-loaded chunk; the public entry chunk does not
  include the admin property pages or gain size from this work.
