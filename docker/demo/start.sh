#!/bin/sh
# Starts the public demo: loads the example school, runs the scheduled tasks in
# the background (the nightly reset among them) and then Apache.
set -eu
cd /var/www/html/api

# The storage volume starts empty, or comes from an older version.
mkdir -p storage/app/private storage/app/public storage/app/skins storage/logs \
  storage/framework/cache/data storage/framework/sessions storage/framework/views

# The key that protects the sessions: made once and kept in the volume.
if [ -z "${APP_KEY:-}" ]; then
  key=storage/app/private/app.key
  [ -s "$key" ] || (umask 077 && php artisan key:generate --show --no-ansi > "$key")
  APP_KEY=$(cat "$key")
  export APP_KEY
fi
chown -R www-data:www-data storage bootstrap/cache

as_app() { setpriv --reuid=www-data --regid=www-data --init-groups "$@"; }

# Makes the example school again, with this version's tables. It takes a few
# seconds; the copies of whoever was visiting go with the version before.
as_app php artisan demo:reset --force

# With DEMO_PASSWORD set, visitors need the user "demo" and that password. The
# files that are closed to everybody stay closed (AuthMerging And), and the
# container's own health check gets in without it (Require local).
site=/etc/apache2/conf-enabled/demo-password.conf
rm -f "$site"
if [ -n "${DEMO_PASSWORD:-}" ]; then
  printf '%s' "$DEMO_PASSWORD" | htpasswd -niB demo > /etc/apache2/demo.htpasswd
  chown root:www-data /etc/apache2/demo.htpasswd
  chmod 640 /etc/apache2/demo.htpasswd
  cat > "$site" <<'CONF'
<Location "/">
  AuthType Basic
  AuthName "Demo"
  AuthUserFile /etc/apache2/demo.htpasswd
  AuthMerging And
  <RequireAny>
    Require local
    Require user demo
  </RequireAny>
</Location>
CONF
fi
unset DEMO_PASSWORD

(while :; do as_app php artisan schedule:work --quiet || true; sleep 5; done) &

exec apache2-foreground
