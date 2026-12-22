#!/usr/bin/env bash
# Starts Toolshop in Docker, (re)seeds its database and waits until the API and the UI answer.
# The same steps run locally (`npm run app:up`) and in CI. Reseeding resets every record and issues new ids;
# the tests look products, brands and categories up by name, so that is safe at any time.
# Buggy build: SPRINT=sprint5-with-bugs npm run app:up (after `docker compose down -v`, see README).
set -euo pipefail

API_URL="${API_URL:-http://localhost:8091}"
BASE_URL="${BASE_URL:-http://localhost:4200}"

# The cron container runs the Laravel scheduler as root every minute. Against a database that is not seeded yet the
# scheduled commands fail and log the error; on a fresh volume root then creates storage/logs/laravel.log with 644,
# the API (www-data) can no longer write its log, and every request that logs answers 500 with an empty body.
# So cron stays down until the seed is done, and storage goes back to www-data with the log file already in place:
# once the file exists, root only appends to it.
docker compose up -d --scale cron=0
docker compose exec -T -u root laravel-api sh -c \
  'touch /var/www/storage/logs/laravel.log && chown -R www-data:www-data /var/www/storage'

# A reseed starts order numbers over, but the PDFs of the old orders stay in the volume. The PDF job skips a number whose
# file exists, so a new order would never get its own PDF, and its number would open the PDF of an old order.
# Orders have 10 digits in the number, seeded invoices 11: the seeded PDFs stay, because making all 200 again keeps the
# job busy for about 2 minutes.
docker compose exec -T -u root laravel-api sh -c 'rm -f /var/www/storage/app/invoices/INV-??????????.pdf'

# MariaDB takes a while to accept connections after its container starts: retry the seed until it works.
log="$(mktemp)"
seeded=false
for attempt in $(seq 1 30); do
  if docker compose exec -T laravel-api php artisan migrate:fresh --seed --no-interaction >"$log" 2>&1; then
    seeded=true
    break
  fi
  echo "Database not ready yet (attempt $attempt/30)"
  sleep 5
done
if [ "$seeded" != true ]; then
  echo "Seeding failed; last output:" >&2
  cat "$log" >&2
  exit 1
fi
echo "Database seeded"

# The API caches categories and brands for 1 h and product lists for 5 min, and a reseed does not flush that cache:
# without this the UI keeps getting the old ids, and every category or brand filter finds nothing.
docker compose exec -T laravel-api php artisan cache:clear --no-interaction

docker compose up -d cron

# The UI is an Angular dev server that compiles on start; on a CI runner that can take minutes.
curl --silent --show-error --fail --output /dev/null --retry 60 --retry-delay 2 --retry-all-errors "$API_URL/status"
echo "API answers at $API_URL"
curl --silent --show-error --fail --output /dev/null --retry 150 --retry-delay 2 --retry-all-errors "$BASE_URL/"
echo "UI answers at $BASE_URL"

# A fresh dev server builds every lazy module on its first request (~10 s each): do it now, not in the first tests.
node scripts/warm-up.mjs
