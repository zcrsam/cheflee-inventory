# ---- Stage 1: build the React frontend ----
FROM node:22-alpine AS frontend
WORKDIR /build/frontend
COPY frontend/package.json frontend/package-lock.json* ./
RUN npm ci || npm install
COPY frontend/ ./
RUN npm run build

# ---- Stage 2: Laravel + Apache ----
FROM php:8.4-apache

RUN apt-get update && apt-get install -y --no-install-recommends \
      libsqlite3-dev pkg-config unzip git \
    && docker-php-ext-install pdo_sqlite pdo_mysql \
    && a2enmod rewrite \
    && apt-mark manual libssl3 \
    && apt-get purge -y --auto-remove \
    && rm -rf /var/lib/apt/lists/*

# Apache: serve backend/public and honour its .htaccess
RUN sed -i 's|DocumentRoot /var/www/html|DocumentRoot /var/www/html/public|' /etc/apache2/sites-available/000-default.conf \
    && { echo '<Directory /var/www/html/public>'; \
         echo '    AllowOverride All'; \
         echo '    Require all granted'; \
         echo '</Directory>'; } > /etc/apache2/conf-available/laravel.conf \
    && a2enconf laravel

# Composer (production deps only)
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html
COPY backend/ ./
RUN composer install --no-dev --optimize-autoloader --no-interaction
# Built frontend goes into Laravel's public dir
COPY --from=frontend /build/frontend/dist/ ./public/

# Production env defaults (host can override via env vars)
ENV APP_ENV=production \
    APP_DEBUG=false \
    APP_URL=http://localhost \
    DB_CONNECTION=sqlite \
    SESSION_DRIVER=database \
    CACHE_STORE=database \
    QUEUE_CONNECTION=database

RUN chown -R www-data:www-data storage bootstrap/cache
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

EXPOSE 80
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["apache2-foreground"]
