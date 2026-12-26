#!/usr/bin/env bash
# Tests the public demo's container (docker/demo): builds the image, starts it
# and waits until it answers with the example school loaded.
#
#   bash scripts/test-demo.sh
#
# Then starts it again, as after an update, and checks that it asks for a
# password when it is given one. Needs Docker with Compose, and curl.
set -euo pipefail
cd "$(dirname "$0")/.."

WORK=$(mktemp -d)
export APP_URL=http://localhost DEMO_PASSWORD=
# The demo publishes no port (the server's proxy reaches it), so this does.
cat > "$WORK/port.yaml" <<YAML
services:
  app:
    ports: ["127.0.0.1:${PORT:-8091}:80"]
YAML
BASE="http://localhost:${PORT:-8091}"
demo() { docker compose -p tc-demo-test --project-directory . -f docker/demo/compose.yaml -f "$WORK/port.yaml" "$@"; }

cleanup() {
  demo down --volumes --remove-orphans >/dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap cleanup EXIT

fail() { echo "FAIL: $*" >&2; demo logs --tail 40 >&2; exit 1; }
ok() { echo "ok - $*"; }
status() { curl -s -o /dev/null -w '%{http_code}' "$@" || true; }

# The first start loads the example school, which takes a while.
wait_for() {
  for _ in $(seq 120); do
    [ "$(status "$BASE/api/session")" = "$1" ] && return
    sleep 2
  done
  fail "$2"
}

demo build
demo up -d
wait_for 200 "the demo does not start"
ok "the demo starts"

curl -fs "$BASE/" | grep -q '<app-root' || fail "the web app is not served"
curl -fs "$BASE/api/session" | grep -q '"demo":true' || fail "it does not say it is a demo"
ok "the web app and the API answer, as a demo"
[ "$(status "$BASE/api/.env")" != 200 ] || fail "api/.env can be downloaded"
demo exec -T app sh -c 'cd api && setpriv --reuid=www-data --regid=www-data --init-groups php artisan schedule:list' | grep -q demo:reset \
  || fail "the nightly reset is not scheduled"
ok "it starts again every night"

# Two visitors, each with the cookies of their own browser.
visit() { local who=$1; shift; curl -fs -b "$WORK/$who" -c "$WORK/$who" -H 'Accept: application/json' -H 'Sec-Fetch-Site: same-origin' "$@"; }
for who in ana ben; do
  visit "$who" -d role=manager "$BASE/api/auth/demo" | grep -q '"role":"manager"' || fail "$who cannot try it as a manager"
done
visit ana -d 'name=Sala de Ana' "$BASE/api/manager/rooms" >/dev/null || fail "a visitor cannot change their copy"
visit ana "$BASE/api/manager/rooms" | grep -q 'Sala de Ana' || fail "a visitor does not see their change"
! visit ben "$BASE/api/manager/rooms" | grep -q 'Sala de Ana' || fail "a visitor sees what another changed"
ok "each visitor has a copy of their own"

export DEMO_PASSWORD=let-me-in
demo up -d
wait_for 401 "it does not ask for the password"
[ "$(status -u "demo:$DEMO_PASSWORD" "$BASE/api/session")" = 200 ] || fail "the password does not open it"
ok "started again, and asks for the password"
