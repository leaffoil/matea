# Phase 2 manual testing

Use your dev Supabase project (the app reads `VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY` from `.env`). Log in manually in the browser; never put
an admin password or auth token in the repo.

Prerequisite: your auth user must have a matching row in `public.agents` with
`is_active = true`. Agent rows are created manually by the admin (Phase 1
design), not through the public API.

## Checklist

1. While logged out, visit `/admin`. You are redirected to `/admin/login`.
2. Enter a wrong password. The form shows only "Invalid email or password".
3. Log in with the correct password. You land on `/admin` and the header shows
   the agent's `full_name`.
4. Refresh `/admin`. You stay logged in. Visit `/admin/login` while logged in;
   you are redirected to `/admin`.
5. Sign out. You return to `/admin/login`, and pressing the browser Back button
   does not reveal the dashboard (the guard redirects again).
6. Log in with a second auth user that has **no** `agents` row (create one in
   Supabase Dashboard → Authentication → Users, then do not add an agent). You
   see the "No access" screen with a sign-out button. Alternatively, set your
   own agent `is_active` to `false` in the SQL editor and sign in.
7. Open `/admin/login?next=https://evil.example` and
   `/admin/login?next=//evil.example`, log in, and confirm you land on `/admin`,
   never off-site.

## What to expect

- Admin code is lazy-loaded, so the public home page does not download it.
- The client-side guard is cosmetic UX only; database RLS remains the real
  access control.
- Signing out calls `supabase.auth.signOut()` and clears the TanStack Query
  cache, so agent data does not linger.
