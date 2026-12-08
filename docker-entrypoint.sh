#!/bin/sh
set -e
cd /var/www/html

chown -R www-data:www-data storage bootstrap/cache database

# SQLite database file is gitignored, so make sure it exists.
# SQLite also needs write access to the directory (journal files).
touch database/database.sqlite

# APP_KEY is required for encryption/sessions. Generate a throwaway one per
# boot if the host didn't provide one (set APP_KEY env var for a stable key).
if [ -z "$APP_KEY" ]; then
    export APP_KEY="base64:$(head -c 32 /dev/urandom | base64)"
fi

php artisan migrate --force --no-interaction

# Seeders are idempotent (ItemsSeeder skips stores that already have items).
php artisan db:seed --force --no-interaction || true

# Hosts like Render inject $PORT — make Apache listen on it
if [ -n "$PORT" ]; then
    sed -i "s/^Listen 80$/Listen $PORT/" /etc/apache2/ports.conf
    sed -i "s/<VirtualHost \*:80>/<VirtualHost *:$PORT>/" /etc/apache2/sites-enabled/000-default.conf
fi

exec "$@"
