# Phase 3b manual testing: property photos

Use a test listing owned by an active agent. Keep the browser dev server running with
`npm run dev`, or use the deployed admin app. Load `.env` in your shell first:

```sh
set -a
source .env
set +a
```

1. Make a JPEG with fake GPS metadata, then confirm the metadata is present:

   ```sh
   exiftool -GPSLatitude=10.3 -GPSLatitudeRef=N -GPSLongitude=123.9 -GPSLongitudeRef=E photo.jpg
   exiftool photo.jpg
   ```

2. In the admin, open a property edit page and upload `photo.jpg` in the Photos section.

3. Copy the stored file's public URL from the thumbnail (`https://<project>/storage/v1/object/public/property-images/<path>`), download it, and run `exiftool` on the downloaded file. It must contain no GPS, EXIF, or XMP metadata and must be WebP.

4. Check every image served by the anon API for metadata:

   ```sh
   npm run verify:images
   ```

   Every stored image must print `PASS`, and the command must exit 0.

5. Upload a rotated phone photo. Confirm the thumbnail is upright.

6. Rename a text file to `notes.jpg` and try to upload it. It must be rejected before
   reaching storage with the "isn't a JPEG, PNG or WebP photo" message.

7. Upload a large photo. Confirm the stored WebP file is under 2 MB.

8. Use **Make cover**, **Move earlier**, and **Move later**. Reload the page and confirm
   the cover badge and order persist. Only the first photo may have the cover badge.

9. Delete a photo, confirm the in-page confirmation, and reload. Its public URL must no
   longer return the image.

   Note: deleted photos can remain visible at their exact URL until the CDN cache
   expires (observed window: about 50-60s), and the bucket is public, so file access
   is not tied to listing status. Once the cache expires, the missing object responds
   with HTTP 400 and a JSON body whose `code` is `NoSuchKey`.

10. Upload until the listing has 20 photos. Confirm the counter shows `20 of 20 photos`,
    the upload input is disabled, and a direct 21st photo insert is rejected.

11. Confirm the bucket is not listable with only the anon key:

    ```sh
    curl -s -X POST "$VITE_SUPABASE_URL/storage/v1/object/list/property-images" \
      -H "apikey: $VITE_SUPABASE_ANON_KEY" \
      -H "Content-Type: application/json" \
      -d '{"prefix":"","limit":10}'
    ```

    The response must not contain file names.

12. Using the anon API, confirm property images are returned only for active properties:

    ```sh
    curl -s "$VITE_SUPABASE_URL/rest/v1/property_images?select=property_id,storage_path" \
      -H "apikey: $VITE_SUPABASE_ANON_KEY"
    ```

    Repeat for a draft/reserved/sold/rented/archived property id and confirm no rows are
    returned for it.

13. Run the anon Storage API behavioral check after at least one active property has a
    public image:

    ```sh
    node scripts/verify-storage-anon.mjs
    # Or pass an existing storage path explicitly:
    node scripts/verify-storage-anon.mjs '<agent_id>/<property_id>/<image_id>.webp'
    ```

    Confirm anon upload is rejected, anon delete removes 0 objects and the existing
    image remains readable, and anon read returns HTTP 200.

14. Run the owner upload/delete behavior check as the dev admin (credentials from the
    shell environment; cleanup runs even if a check fails):

    ```sh
    node scripts/verify-storage-behavior.mjs '<agent_id>' '<property_id>'
    ```

    Confirm the owner upload returns HTTP 200, anon GET returns HTTP 200 with
    `image/webp`, anon DELETE removes 0 objects and the image remains readable, owner
    DELETE returns HTTP 200, the object is absent from the owner list and
    `storage.objects`, and a cache-busted public URL returns HTTP 400 with
    `NoSuchKey`. The plain public URL is polled every 10s for up to 120s: HTTP 400/404
    with a `NoSuchKey` (or `statusCode` 404) JSON body passes; if it still returns
    HTTP 200 after 120s, the script prints a WARN and exits 0 when no other check
    failed.
