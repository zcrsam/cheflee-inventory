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

Deploy as a Docker web service using the included `render.yaml` blueprint.
The image uses **SQLite** — no external database needed. Required env vars:

- `APP_KEY` (render.yaml generates one)
- `DB_CONNECTION=sqlite` (set by render.yaml)

Everything else has sane defaults (database sessions, file cache).
Migrations and the item seed run automatically on boot.

### Data safety on the free tier

The SQLite file lives inside the container, so it resets if the service is
deleted/redeployed. Protect your data:

- The app **auto-backups all inventory data to the browser** on every change
  and falls back to it when offline.
- **Dashboard → Export CSV** for stock reports.
- **Settings → Backup data** (admin) downloads a full JSON backup —
  export regularly and use **Restore backup** after any redeploy.

### Optional: external MySQL

The image also includes `pdo_mysql`. To use MySQL later (e.g. Aiven), set
`DB_CONNECTION=mysql` plus `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`,
`DB_PASSWORD` (and `MYSQL_ATTR_SSL_CA_PEM` with the provider's CA cert for
TLS-required hosts).

Local docker smoke test:

```bash
docker build -t lkg-inventory .
docker run -p 8080:80 -e APP_KEY="base64:..." lkg-inventory
```
