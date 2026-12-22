# Matea

Property listing website for a real estate agent in the Philippines. Built with React, TypeScript, Vite, Tailwind CSS, and Supabase.

This repository contains the project scaffold, the Supabase schema with RLS,
and a protected admin shell (login, guard, and empty dashboard). Property
management is not built yet.

## Setup

Requires Node.js 22+ and npm.

```bash
npm install
cp .env.example .env
# fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then:
npm run dev
```

## Environment variables

| Variable                  | Description                                              |
| ------------------------- | -------------------------------------------------------- |
| `VITE_SUPABASE_URL`       | Supabase project URL (Project Settings → API).           |
| `VITE_SUPABASE_ANON_KEY`  | Supabase anon/public key. Safe for the browser.          |
| `VITE_TURNSTILE_SITE_KEY` | Cloudflare Turnstile site key for the public inquiry form. |

The app throws a clear error at startup if the Supabase variables are missing.

Never commit `.env` files or the Supabase `service_role` key. This repository is public, and anything prefixed with `VITE_` is shipped to the browser.

## Scripts

| Script              | What it does                                          |
| ------------------- | ----------------------------------------------------- |
| `npm run dev`       | Start the Vite dev server.                            |
| `npm run build`     | Type-check and build for production into `dist/`.     |
| `npm run preview`   | Serve the production build locally.                   |
| `npm run lint`      | Run ESLint.                                           |
| `npm run typecheck` | Run the TypeScript compiler with `--noEmit`.          |
| `npm run format`    | Format the codebase with Prettier.                    |
| `npm run gen:types` | Generate Supabase types into `src/types/database.ts`. |

`gen:types` expects a local Supabase stack (`supabase start`) or a linked project.

## Project structure

```
src/
  app/          # Router and providers
  features/     # properties, inquiries, agents, admin, auth
  components/ui # Shared UI components
  lib/          # Supabase client and helpers
  types/        # Shared types and generated database types
supabase/       # Supabase CLI config and migrations
```

## Deployment

Deployed on Vercel. `vercel.json` rewrites all routes to `index.html` so deep links work on refresh. Configure the three env vars in the Vercel project settings; they are not committed.
