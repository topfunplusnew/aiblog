#!/usr/bin/env sh
set -eu

CRON_SCHEDULE="${CRON_SCHEDULE:-${GEEKPARK_CRAWLER_CRON_SCHEDULE:-0 * * * *}}"
QUERY="${QUERY:-${GEEKPARK_CRAWLER_QUERY:-ai}}"
PAGE_START="${PAGE_START:-${GEEKPARK_CRAWLER_PAGE_START:-1}}"
DETAIL_COUNT="${DETAIL_COUNT:-${GEEKPARK_CRAWLER_DETAIL_COUNT:-5}}"
MAX_PAGES="${MAX_PAGES:-${GEEKPARK_CRAWLER_MAX_PAGES:-10}}"
LIMIT="${LIMIT:-${GEEKPARK_CRAWLER_LIMIT:-10}}"
IMPORT_URL="${IMPORT_URL:-${GEEKPARK_CRAWLER_IMPORT_URL:-http://app:3000/api/ingest/geekpark}}"
IMPORT_TIMEOUT="${IMPORT_TIMEOUT:-${GEEKPARK_CRAWLER_IMPORT_TIMEOUT:-600}}"
BOT_TOKEN="${BOT_TOKEN:-${GEEKPARK_CRAWLER_BOT_TOKEN:-}}"
LOG_FILE="${LOG_FILE:-${GEEKPARK_CRAWLER_LOG_FILE:-/var/log/crawler/geekpark-cron.log}}"
TZ_VALUE="${TZ:-${GEEKPARK_CRAWLER_TZ:-UTC}}"
APP_READY_URL="${APP_READY_URL:-$(printf '%s' "${IMPORT_URL}" | sed 's#^\(https\{0,1\}://[^/]*\).*$#\1/api/articles?limit=1#')}"

if [ -z "${BOT_TOKEN}" ]; then
  echo "BOT_TOKEN is required for geekpark crawler service" >&2
  exit 1
fi

if [ -f "/usr/share/zoneinfo/${TZ_VALUE}" ]; then
  ln -snf "/usr/share/zoneinfo/${TZ_VALUE}" /etc/localtime
  printf '%s\n' "${TZ_VALUE}" >/etc/timezone
fi

export TZ="${TZ_VALUE}"

wait_for_app() {
  echo "GeekPark crawler waiting for app readiness: ${APP_READY_URL}"

  while true; do
    if curl --silent --show-error --fail --max-time 5 "${APP_READY_URL}" >/dev/null; then
      echo "App is ready"
      return 0
    fi

    sleep 2
  done
}

cat >/etc/ai-blog-geekpark-crawler.env <<EOF
QUERY='${QUERY}'
PAGE_START='${PAGE_START}'
DETAIL_COUNT='${DETAIL_COUNT}'
MAX_PAGES='${MAX_PAGES}'
LIMIT='${LIMIT}'
IMPORT_URL='${IMPORT_URL}'
IMPORT_TIMEOUT='${IMPORT_TIMEOUT}'
BOT_TOKEN='${BOT_TOKEN}'
LOG_FILE='${LOG_FILE}'
TZ='${TZ_VALUE}'
EOF

touch "${LOG_FILE}"

cat >/etc/cron.d/ai-blog-geekpark-crawler <<EOF
SHELL=/bin/sh
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
TZ=${TZ_VALUE}
CRON_TZ=${TZ_VALUE}
${CRON_SCHEDULE} root /usr/local/bin/run-crawler-geekpark.sh >> /proc/1/fd/1 2>> /proc/1/fd/2
EOF

chmod 0644 /etc/cron.d/ai-blog-geekpark-crawler

echo "GeekPark crawler cron configured: ${CRON_SCHEDULE}"
echo "GeekPark crawler timezone configured: ${TZ_VALUE}"
echo "GeekPark crawler import target: ${IMPORT_URL}"
wait_for_app

echo "Running initial GeekPark crawler job before starting cron"
if /usr/local/bin/run-crawler-geekpark.sh; then
  echo "Initial GeekPark crawler job completed"
else
  echo "Initial GeekPark crawler job failed; cron will continue running" >&2
fi

exec cron -f
