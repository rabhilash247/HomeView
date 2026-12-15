# HomeView — Smart Community Energy Sharing Network

Smart-home and community energy-sharing dashboard built with React, TypeScript, Tailwind CSS, React Three Fiber, Recharts, TanStack Query, and Supabase (Postgres, Auth, Row Level Security, Realtime, Vault, and Edge Functions).

## Features & Routes

- **My Appliances (`/`)** — Live grid carbon intensity, 24-hour best-time forecast chart, smart appliance controls (Power, Auto, Grid-responsive), grid frequency support, weekly clean energy savings, and activity log.
- **Home Flow (`/home-flow`)** — Live solar, battery, home load, and export stats, interactive cutaway power-flow diagram, Priority Flow Ladder, Surplus Controls, 24-hour generation & expected-vs-actual charts, Fault Simulator, and Neighbours on Solar Link.
- **Energy Share (`/share`)** — Society stats (**Solar made**, **Energy used**, **Shared with neighbours**, **Bought from grid**), interactive 3D neighbourhood microgrid with camera presets (**Overview**, **My Home**, **EV Maple**, **EV Palm**, **Grid**, **Reset**), lighting modes (**Day**, **Mid Day**, **Night**) and live flow list, peer-to-peer solar sharing, Auto sharing controls, circular kW power dial, fair-price slider, incoming/outgoing requests, sharing history with CSV export, and interactive Help & Detailed Energy Breakdown modals.
- **Settings (`/settings`)** — Unified settings page opened from the profile menu with **Location** (home details, grid zone & carbon intensity), **HomeLink** (solar inverter & smart meter connections stored securely in Supabase Vault), and **Account** (personal profile management & account deletion).
- **Home Assistance** — Floating AI assistant powered by Claude (`ANTHROPIC_API_KEY`) with live Supabase telemetry context, Clear history menu, emoji picker, file attachments, and microphone voice input.
- **Theme** — Light, Dark, and System theme switching from the sidebar profile menu.

## Project Structure

- `shared/schemas/` — Zod schemas shared between `web/` and `supabase/functions/`
- `web/` — React + Vite + TypeScript strict frontend (dev server on `http://localhost:1803/`)
- `supabase/migrations/` — 9 SQL migrations (`0001`–`0009`): schema, RLS policies, Vault secret helper, Realtime publications, views, `pg_cron` setup, automatic new-user onboarding trigger, and hardened function grants
- `supabase/functions/` — Deno Edge Functions (`grid-refresh`, `grid-status`, `device-connect`, `device-sync`, `assistant`)
- `supabase/seed.sql` — Local development seed data **only** (guarded against production)
- `scripts/` — `check-env.mjs` and `verify-go-live.mjs`

## Database Schema

Row Level Security (RLS) is enabled on every table:

- `profiles`, `homes`, `auto_sharing_settings`
- `appliances`, `activity_log`
- `neighbours`, `community_layouts`, `community_nodes`
- `share_offers`, `share_requests`
- `energy_readings`, `grid_forecast`
- `device_connections` (access keys stored only in Supabase Vault; `vault_secret_id` is revoked from client roles)

Realtime is enabled on `share_requests`, `energy_readings`, `activity_log`, and `appliances`.

## Environment Variables

| Variable | Where it lives | Purpose |
|---|---|---|
| `VITE_SUPABASE_URL` | `web/.env` | Public Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | `web/.env` | Public anon key (protected by RLS) |
| `ELECTRICITY_MAPS_API_KEY` | Supabase Edge Function secret | Carbon intensity, renewable share, 24h forecast |
| `ANTHROPIC_API_KEY` (or `LLM_API_KEY`) | Supabase Edge Function secret | Claude AI responses for Home Assistance |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase Edge Function secret (automatic) | Server-side writes in `grid-refresh`, `device-connect`, `device-sync` |

## Local Development

```bash
# 1. Install dependencies
npm install

# 2. Copy .env.example to web/.env and fill VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY
cp .env.example web/.env

# 3. Verify frontend environment variables (values are never printed)
npm run check-env

# 4. Run frontend dev server on http://localhost:1803/
npm run dev
```

Useful scripts:

```bash
npm run typecheck       # Strict TypeScript check
npm run lint            # ESLint check
npm run build           # Production build
npm run check-env       # Confirm required web/.env variables exist
npm run verify-go-live  # Verify live Supabase RLS, forecast, and Edge Functions
```

> **Warning:** `supabase/seed.sql` is for local development **only** and includes a production guard. Never execute it against a live Supabase project.

## Go Live

Follow these steps in order to connect your Supabase project and API keys:

1. **Create & link your Supabase project**
   ```bash
   npx supabase login
   npx supabase link --project-ref <YOUR_PROJECT_REF>
   ```
2. **Apply database migrations** (`0001`–`0009`)
   ```bash
   npx supabase db push
   ```
3. **Configure frontend environment variables** in `web/.env`:
   ```env
   VITE_SUPABASE_URL=https://<YOUR_PROJECT_REF>.supabase.co
   VITE_SUPABASE_ANON_KEY=<YOUR_ANON_KEY>
   ```
   Confirm with `npm run check-env`.
4. **Set Edge Function secrets**
   ```bash
   npx supabase secrets set ELECTRICITY_MAPS_API_KEY=<KEY> ANTHROPIC_API_KEY=<KEY>
   ```
5. **Deploy Edge Functions**
   ```bash
   npx supabase functions deploy grid-refresh
   npx supabase functions deploy grid-status
   npx supabase functions deploy device-connect
   npx supabase functions deploy device-sync
   npx supabase functions deploy assistant
   ```
6. **Schedule `grid-refresh` and populate `grid_forecast`**
   - Store `homeview_project_url` and `homeview_service_role_key` in Supabase Vault so the `pg_cron` job (`0007_grid_refresh_cron.sql`) refreshes carbon data every 30 minutes.
   - Invoke `grid-refresh` once manually from the Supabase Dashboard or CLI.
7. **Confirm Realtime** is active on `share_requests`, `energy_readings`, `activity_log`, and `appliances`.
8. **Run verification & smoke tests**
   ```bash
   npm run verify-go-live
   ```
   - Sign up / sign in and confirm your profile and starter home are provisioned automatically
   - Confirm **My Appliances** loads live `grid_forecast` and toggles persist
   - Confirm **Home Flow** renders live solar flow, charts, and fault simulation
   - Confirm **Energy Share** renders the 3D neighbourhood with **My Home**, **EV Maple**, **EV Palm**, and **Grid** presets
   - Confirm **Energy Share** creates offers/requests, opens Help & Breakdown modals, and exports CSV
   - Confirm **Settings → HomeLink** connects devices via Vault without ever exposing keys
   - Confirm a second user cannot read the first user's rows
