# The public demo as a container, for a server that runs Docker (Coolify).
# Schools don't use this: they upload the release zip to ordinary hosting.
# Built from the repository root: see compose.yaml next to this file.

# 1. The same files as the release zip. Composer's image has PHP, git and unzip;
# Node is copied in from its own.
FROM composer:2@sha256:e9b7acaf51666397cca0df2e570b7e1bf01a3bb8154737244025b6e215baaa0e AS build
COPY --from=node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400 /usr/local/bin/node /usr/local/bin/node
COPY --from=node:22-alpine@sha256:83d923b3c7447fd998cbada9d918d67f64efc7375a104f4ce681f0e8cd496400 /usr/local/lib/node_modules /usr/local/lib/node_modules
RUN ln -s ../lib/node_modules/corepack/dist/corepack.js /usr/local/bin/corepack \
 && corepack enable
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 NG_CLI_ANALYTICS=false
WORKDIR /src
COPY . .
RUN pnpm install --frozen-lockfile && pnpm release

# 2. Apache and PHP, as on a school's hosting.
FROM php:8.4-apache@sha256:1811802e779f3f1926156ff8d1b299437cc161cd8272c2db0144bb79273fcff9
RUN a2enmod rewrite headers deflate expires \
 && sed -i 's/AllowOverride None/AllowOverride All/' /etc/apache2/apache2.conf \
 && mv "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"
COPY docker/demo/workers.conf /etc/apache2/conf-enabled/workers.conf
COPY --from=build /src/build/stage /var/www/html
COPY docker/demo/start.sh /usr/local/bin/start-demo
# Always a demo, never a real school. It needs no database server: the example
# school and each visitor's copy of it are SQLite files, which PHP's image can read.
ENV APP_ENV=production APP_DEBUG=false \
    DANCE_DEMO_MODE=true DANCE_ASSUME_INSTALLED=true \
    LOG_CHANNEL=stderr LOG_LEVEL=warning MAIL_MAILER=log \
    DEMO_WORKERS=50
VOLUME /var/www/html/api/storage
HEALTHCHECK --interval=60s --timeout=5s --start-period=3m --retries=3 \
  CMD curl -fsS -o /dev/null http://localhost/api/session
CMD ["sh", "/usr/local/bin/start-demo"]
