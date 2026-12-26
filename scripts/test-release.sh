#!/usr/bin/env bash
# Tests a release zip the way a school runs it: extracted into an Apache
# folder (PHP 8.3, mod_rewrite, .htaccess allowed) with a MariaDB database.
#
#   bash scripts/test-release.sh build/twist-and-click-1.0.0.zip [subfolder]
#
# Checks that the pages load, that private files (api/.env, the code, the
# logs) cannot be downloaded, runs the install wizard through its API, logs
# in as the new manager and checks that the app can write its .htaccess and
# use a skin copied to its folder. Then updates it to a later version and goes
# back.
# With a subfolder (e.g. "classes"), the zip goes in /classes/ instead of the
# root, as for a school that installs it at myschool.com/classes.
# Needs Docker, curl, unzip and python3.
set -euo pipefail

ZIP=$(realpath "$1")
SUB=${2:-}
PORT=${PORT:-8090}
NAME=tc-release-test
WORK=$(mktemp -d)
SITE="$WORK/site"
APP="$SITE${SUB:+/$SUB}"
BASE="http://localhost:$PORT${SUB:+/$SUB}"
JAR="$WORK/cookies"

cleanup() {
  docker rm -f "$NAME-web" "$NAME-db" >/dev/null 2>&1 || true
  docker network rm "$NAME" >/dev/null 2>&1 || true
  rm -rf "$WORK" 2>/dev/null || true
}
trap cleanup EXIT
cleanup

fail() { echo "FAIL: $*" >&2; docker logs "$NAME-web" 2>&1 | tail -20 >&2; exit 1; }
ok() { echo "ok - $*"; }

mkdir -p "$APP"
unzip -q "$ZIP" -d "$APP"

echo "Starting MariaDB and Apache + PHP 8.3"
docker network create "$NAME" >/dev/null
docker run -d --name "$NAME-db" --network "$NAME" \
  -e MARIADB_ROOT_PASSWORD=root -e MARIADB_DATABASE=dance -e MARIADB_USER=school -e MARIADB_PASSWORD=school-pass \
  mariadb:10.6 >/dev/null
docker build -q -t "$NAME-web" - >/dev/null <<'DOCKERFILE'
FROM php:8.3-apache
RUN docker-php-ext-install pdo_mysql \
 && a2enmod rewrite headers deflate expires \
 && sed -i 's/AllowOverride None/AllowOverride All/' /etc/apache2/apache2.conf
DOCKERFILE
docker run -d --name "$NAME-web" --network "$NAME" -p "$PORT:80" -v "$SITE:/var/www/html" "$NAME-web" >/dev/null
# The hosting's user owns the files, as after an upload.
docker exec "$NAME-web" chown -R www-data:www-data /var/www/html
for _ in $(seq 60); do
  docker exec "$NAME-db" healthcheck.sh --connect >/dev/null 2>&1 && break
  sleep 1
done
for _ in $(seq 30); do
  curl -fs -o /dev/null "$BASE/" && break
  sleep 1
done

# Whether the page at $1 contains $2. The page is read whole first: with
# pipefail, `curl | grep -q` fails at random when grep stops reading early.
serves() {
  local body
  body=$(curl -fsS "$BASE/$1") && grep -qF -- "$2" <<<"$body"
}

# 1. The Angular app, also on a deep link (reloading a page).
serves "" '<app-root' || fail "index.html is not served"
serves manager/students '<app-root' || fail "deep links do not reach index.html"
# Every language of the app has its guides: Settings links to them.
for file in "$APP"/i18n/*.json; do
  lang=$(basename "$file" .json)
  for guide in install manager skins; do
    serves "guides/$lang/$guide.html" '<h1' || fail "the guide $lang/$guide is not served"
  done
done
serves THIRD-PARTY-NOTICES.txt 'Package: laravel/framework' || fail "no open-source notices"
serves LICENSE 'Copyright' || fail "no LICENSE"
serves manager/students "<base href=\"/${SUB:+$SUB/}\">" || fail "index.php does not set <base href> to the folder"
ok "pages load"

# 2. Nothing private can be downloaded.
private_closed() {
  local body
  body=$(curl -s "$BASE/$1")
  if grep -q "$2" <<<"$body"; then fail "$1 can be downloaded"; fi
}
private_closed api/.env.example "APP_KEY"
private_closed api/composer.json '"require"'
private_closed api/artisan "Illuminate"
private_closed api/config/database.php "DB_PASSWORD"
ok "private files are closed"

# 3. The install wizard, through the API as the Angular wizard calls it.
api() {
  local method=$1 path=$2 data=${3:-}
  local xsrf
  xsrf=$({ awk '$6 == "XSRF-TOKEN" { print $7 }' "$JAR" 2>/dev/null || true; } | python3 -c 'import sys, urllib.parse; print(urllib.parse.unquote(sys.stdin.read().strip()))')
  curl -s -b "$JAR" -c "$JAR" -X "$method" "$BASE/api/$path" \
    -H 'Accept: application/json' -H 'Content-Type: application/json' \
    -H "Origin: http://localhost:$PORT" -H 'Sec-Fetch-Site: same-origin' \
    ${xsrf:+-H "X-XSRF-TOKEN: $xsrf"} ${data:+-d "$data"}
}
status=$(api GET install/status)
python3 -c 'import json, sys
s = json.loads(sys.argv[1])
bad = [r for r in s["requirements"] if not r["ok"]]
sys.exit(1 if bad or s["installed"] else 0)' "$status" || fail "requirements not met: $status"
# The setup code: a PHP file with a random name that shows nothing from the web.
CODE_FILE=$(docker exec "$NAME-web" sh -c "ls /var/www/html${SUB:+/$SUB}/api/storage/app/install-code-*.php" | head -1)
[ -n "$CODE_FILE" ] || fail "no setup code file after install/status"
CODE=$(docker exec "$NAME-web" grep -o '[A-Z2-9]\{4\}-[A-Z2-9]\{4\}-[A-Z2-9]\{4\}' "$CODE_FILE" | head -1)
[ -n "$CODE" ] || fail "no setup code in $CODE_FILE"
private_closed "api/storage/app/$(basename "$CODE_FILE")" "$CODE"
ok "the setup code cannot be read from the web"
installed=$(api POST install "$(python3 -c 'import json, sys; print(json.dumps({
  "setup_code": sys.argv[1],
  "db": {"driver": "mysql", "host": "'"$NAME"'-db", "port": 3306, "database": "dance", "username": "school", "password": "school-pass"},
  "school_name": "Release test", "timezone": "Europe/Madrid", "locale": "es",
  "manager_name": "Marta", "manager_email": "marta@example.com", "manager_password": "Release-Test-1!",
  "demo_data": True}))' "$CODE")")
grep -q '"installed":true' <<<"$installed" || fail "install: $installed"
# Links in emails and the calendar feed start at the app's own address.
docker exec "$NAME-web" grep -q "^APP_URL=\"\?http://localhost:$PORT${SUB:+/$SUB}\"\?$" "/var/www/html${SUB:+/$SUB}/api/.env" \
  || fail "APP_URL does not include the folder"
ok "install wizard"

# 4. The new manager logs in, and the app reads its own settings.
rm -f "$JAR"
api GET session >/dev/null
login=$(api POST auth/login '{"email":"marta@example.com","password":"Release-Test-1!"}')
grep -q '"role":"manager"' <<<"$login" || fail "login: $login"
system=$(api GET manager/system)
python3 -c 'import json, sys
s = json.loads(sys.argv[1])
assert "MariaDB" in (s["database"]["version"] or ""), s["database"]
assert s["https"]["available"], "the app cannot write its .htaccess"
assert s["demo_data"], "no demo school"' "$system" || fail "system: $system"
ok "manager login, demo school, writable .htaccess"

# The skins that ship with the app are listed, and one copied by hand to the
# school's folder works, stays closed to the web and can be removed.
docker exec -i -u www-data "$NAME-web" sh -c "cd /var/www/html${SUB:+/$SUB}/api/storage/app/skins && mkdir neon && cat > neon/skin.json" \
  <<<'{"format": 1, "id": "neon", "name": "Neon", "light": {"stage": "#1a0010"}}' || fail "no folder for the school's skins"
skins=$(api GET manager/skins)
grep -q '"removable":false' <<<"$skins" || fail "no skins in the release: $skins"
grep -q '"id":"neon"' <<<"$skins" || fail "a skin copied by hand is not listed: $skins"
private_closed api/storage/app/skins/neon/skin.json '"format"'
api DELETE manager/skins/neon >/dev/null
skins=$(api GET manager/skins)
if grep -q '"id":"neon"' <<<"$skins"; then fail "the skin was not removed"; fi
ok "skins"

# 5. api/.env exists now and is still closed; so are the logs.
private_closed api/.env "APP_KEY"
private_closed api/storage/logs/laravel.log "local\."
ok "api/.env stays closed after installing"

# 6. Going back to this version after uploading a later one, as the guide says:
# its zip is extracted on top again, and the later version's files stay. The
# app must not ask for an update that is not its own.
LATER=2999_01_01_000001_of_a_later_version
upload_later() {
  docker exec -i "$NAME-web" sh -c "cd /var/www/html${SUB:+/$SUB}/api && cat > database/migrations/$LATER.php && echo $LATER >> MIGRATIONS" <<'PHP'
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('of_a_later_version', fn ($table) => $table->id());
    }
};
PHP
}
extract_again() {
  unzip -qo "$ZIP" -d "$WORK/again"
  docker cp -q "$WORK/again/." "$NAME-web:/var/www/html${SUB:+/$SUB}/"
  docker exec "$NAME-web" chown -R www-data:www-data /var/www/html
}
upload_later
grep -q '"update_required":true' <<<"$(api GET manager/students)" || fail "a later version does not ask for its update"
extract_again
grep -q '"data"' <<<"$(api GET manager/students)" || fail "going back before updating the database asks for an update"
upload_later
updated=$(api POST manager/system/update)
grep -q "$LATER" <<<"$updated" || fail "update: $updated"
grep -q '"data"' <<<"$(api GET manager/students)" || fail "the app does not work after an update"
extract_again
grep -q '"data"' <<<"$(api GET manager/students)" || fail "going back after updating the database does not work"
ok "update and going back to the previous version"

# 7. Long-lived caching for the hashed files, none for index.html.
headers=$(curl -sI "$BASE/")
grep -qi '^cache-control: no-cache' <<<"$headers" || fail "index.html may be cached"
asset=$(curl -s "$BASE/" | grep -o 'main-[A-Za-z0-9]*\.js' | awk 'NR == 1')
if [ -n "$asset" ]; then
  asset_headers=$(curl -sI "$BASE/$asset")
  grep -qi '^cache-control: .*immutable' <<<"$asset_headers" || fail "$asset is not cached for long"
  gzip_headers=$(curl -s -o /dev/null -D - -H 'Accept-Encoding: gzip' "$BASE/$asset")
  grep -qi '^content-encoding: gzip' <<<"$gzip_headers" || fail "$asset is not compressed"
fi
ok "cache and compression headers"

echo "Release zip works${SUB:+ in /$SUB}."
