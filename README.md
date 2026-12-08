# LKG MART — Inventory System

React + Laravel + SQLite inventory app (same architecture as cheflee-hris).

## Layout

- `frontend/` — React 19 + Vite app (all UI: dashboard, stocks grid, deliveries, activity log, settings)
- `backend/` — Laravel API (Sanctum token auth, `/api/*`)
- `Dockerfile` + `docker-entrypoint.sh` — multi-stage build: React `dist/` is copied into `backend/public/`; Apache serves the SPA and `/api/*`
- `render.yaml` — Render blueprint (Docker web service)
- `index.html`, `inventory-management.html`, `supabase/` — legacy Supabase version (kept for reference)

## Local development

```bash
# backend (uses MySQL via backend/.env — or switch DB_CONNECTION=sqlite)
cd backend && php artisan migrate --seed && php artisan serve --port=8080

# frontend (proxies /api -> localhost:8080)
cd frontend && npm install && npm run dev
```

First run: open the app — the login screen offers **Create account** while no users exist.

The item catalog is seeded from `backend/database/seeders/data/items.json`
(regenerate with `node tools/extract-items.mjs` after editing the legacy HTML data blocks).

## Production (Render + Aiven MySQL)

Deploy as a Docker web service backed by an external MySQL database
(e.g. free tier at https://aiven.io). Required env vars:

- `APP_KEY` (render.yaml generates one)
- `DB_CONNECTION=mysql`
- `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD` — from the
  Aiven service overview page

Migrations and the item seed run automatically on boot.

Fallback: set `DB_CONNECTION=sqlite` and remove the `DB_*` vars for a
zero-config SQLite deploy (no persistence on Render's free tier).

Local docker smoke test:

```bash
docker build -t lkg-inventory .
docker run -p 8080:80 -e APP_KEY="base64:..." lkg-inventory
```
