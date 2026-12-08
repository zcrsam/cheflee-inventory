#!/bin/sh
set -e
cd /var/www/html

chown -R www-data:www-data storage bootstrap/cache database

# SQLite database file is gitignored, so make sure it exists.
# SQLite also needs write access to the directory (journal files).
if [ "$DB_CONNECTION" = "sqlite" ] || [ -z "$DB_CONNECTION" ]; then
    touch database/database.sqlite
fi

# If the host provides the DB CA cert as a PEM env var (e.g. Aiven), write it
# to a file so PDO::MYSQL_ATTR_SSL_CA can use it.
if [ -n "$MYSQL_ATTR_SSL_CA_PEM" ]; then
    mkdir -p storage/app
    printf '%s' "$MYSQL_ATTR_SSL_CA_PEM" > storage/app/db-ca.pem
    export MYSQL_ATTR_SSL_CA=/var/www/html/storage/app/db-ca.pem
fi

# APP_KEY is required for encryption/sessions. Generate a throwaway one per
# boot if the host didn't provide one (set APP_KEY env var for a stable key).
if [ -z "$APP_KEY" ]; then
    export APP_KEY="base64:$(head -c 32 /dev/urandom | base64)"
fi

# Migrations need the database; on cold starts an external DB can take a few
# seconds. Retry briefly before giving up.
tries=0
until php artisan migrate --force --no-interaction; do
    tries=$((tries + 1))
    if [ "$tries" -ge 12 ]; then
        echo "migrate failed after $tries attempts — continuing anyway" >&2
        break
    fi
    echo "migrate failed (attempt $tries), retrying in 5s…" >&2
    sleep 5
done

# Seeders are idempotent (ItemsSeeder skips stores that already have items).
php artisan db:seed --force --no-interaction || true

# Migrations/seed run as root and can create root-owned files (e.g. the SQLite
# database). Apache runs as www-data and must be able to write them.
chown -R www-data:www-data storage bootstrap/cache database

# Hosts like Render inject $PORT — make Apache listen on it
if [ -n "$PORT" ]; then
    sed -i "s/^Listen 80$/Listen $PORT/" /etc/apache2/ports.conf
    sed -i "s/<VirtualHost \*:80>/<VirtualHost *:$PORT>/" /etc/apache2/sites-enabled/000-default.conf
fi

exec "$@"
