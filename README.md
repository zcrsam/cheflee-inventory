# LKG MART — Inventory System

React + Laravel + MySQL inventory app (same architecture as cheflee-hris).

## Layout

- `frontend/` — React 19 + Vite app (all UI: dashboard, stocks grid, deliveries, activity log, settings)
- `backend/` — Laravel API (Sanctum token auth, `/api/*`)
- `Dockerfile` + `docker-entrypoint.sh` — multi-stage build: React `dist/` is copied into `backend/public/`; Apache serves the SPA and `/api/*`
- `render.yaml` — Render blueprint (Docker web service)
- `index.html`, `inventory-management.html`, `supabase/` — legacy Supabase version (kept for reference)

## Local development

```bash
# backend (MySQL must be running, DB cheflee_inventory)
cd backend && php artisan migrate --seed && php artisan serve --port=8080

# frontend (proxies /api -> localhost:8080)
cd frontend && npm install && npm run dev
```

First run: open the app — the login screen offers **Create account** while no users exist.

The item catalog is seeded from `backend/database/seeders/data/items.json`
(regenerate with `node tools/extract-items.mjs` after editing the legacy HTML data blocks).

## Production (Render)

Deploy as a Docker web service. Required env vars:

- `APP_KEY` (render.yaml generates one)
- `DB_CONNECTION=mysql`, `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`

Render has no managed MySQL — point `DB_*` at an external MySQL host
(e.g. Aiven free tier). Migrations and the item seed run automatically on boot.

Local docker smoke test:

```bash
docker build -t lkg-inventory .
docker run -p 8080:80 -e DB_HOST=host.docker.internal -e DB_DATABASE=cheflee_inventory \
  -e DB_USERNAME=root -e DB_PASSWORD= -e APP_KEY="base64:..." lkg-inventory
```
