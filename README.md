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

## Production (Render)

Deploy as a Docker web service. The image uses **SQLite** (same as HRIS) —
no external database needed. Required env vars:

- `APP_KEY` (render.yaml generates one)

Everything else has sane defaults (`DB_CONNECTION=sqlite`, database sessions,
file cache). Migrations and the item seed run automatically on boot.

Note: SQLite lives inside the container, so data resets if the service is
deleted/redeployed from scratch. Use **Settings → Backup data** regularly,
or attach a Render Disk / switch to external MySQL (`pdo_mysql` is installed;
set `DB_CONNECTION=mysql` + `DB_HOST`/`DB_PORT`/`DB_DATABASE`/`DB_USERNAME`/
`DB_PASSWORD`) for persistent data.

Local docker smoke test:

```bash
docker build -t lkg-inventory .
docker run -p 8080:80 -e APP_KEY="base64:..." lkg-inventory
```
