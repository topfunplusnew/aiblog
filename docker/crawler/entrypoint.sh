#!/usr/bin/env sh
set -eu

CRON_SCHEDULE="${CRON_SCHEDULE:-${CRAWLER_CRON_SCHEDULE:-0 * * * *}}"
QUERY="${QUERY:-${CRAWLER_QUERY:-ai}}"
SUBTYPE="${SUBTYPE:-${CRAWLER_SUBTYPE:-news}}"
BASIS="${BASIS:-${CRAWLER_BASIS:-time}}"
DETAIL_COUNT="${DETAIL_COUNT:-${CRAWLER_DETAIL_COUNT:-5}}"
MAX_PAGES="${MAX_PAGES:-${CRAWLER_MAX_PAGES:-10}}"
LIMIT="${LIMIT:-${CRAWLER_LIMIT:-10}}"
IMPORT_URL="${IMPORT_URL:-${CRAWLER_IMPORT_URL:-http://app:3000/api/ingest/tmtpost}}"
IMPORT_TIMEOUT="${IMPORT_TIMEOUT:-${CRAWLER_IMPORT_TIMEOUT:-600}}"
BOT_TOKEN="${BOT_TOKEN:-${CRAWLER_BOT_TOKEN:-}}"
LOG_FILE="${LOG_FILE:-${CRAWLER_LOG_FILE:-/var/log/crawler/cron.log}}"
TZ_VALUE="${TZ:-${CRAWLER_TZ:-UTC}}"
APP_READY_URL="${APP_READY_URL:-$(printf '%s' "${IMPORT_URL}" | sed 's#^\(https\{0,1\}://[^/]*\).*$#\1/api/articles?limit=1#')}"

if [ -z "${BOT_TOKEN}" ]; then
  echo "BOT_TOKEN is required for crawler service" >&2
  exit 1
fi

if [ -f "/usr/share/zoneinfo/${TZ_VALUE}" ]; then
  ln -snf "/usr/share/zoneinfo/${TZ_VALUE}" /etc/localtime
  printf '%s\n' "${TZ_VALUE}" >/etc/timezone
fi

export TZ="${TZ_VALUE}"

wait_for_app() {
  echo "Waiting for app readiness: ${APP_READY_URL}"

  while true; do
    if curl --silent --show-error --fail --max-time 5 "${APP_READY_URL}" >/dev/null; then
      echo "App is ready"
      return 0
    fi

    sleep 2
  done
}

cat >/etc/ai-blog-crawler.env <<EOF
QUERY='${QUERY}'
SUBTYPE='${SUBTYPE}'
BASIS='${BASIS}'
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

cat >/etc/cron.d/ai-blog-crawler <<EOF
SHELL=/bin/sh
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
TZ=${TZ_VALUE}
CRON_TZ=${TZ_VALUE}
${CRON_SCHEDULE} root /usr/local/bin/run-crawler.sh >> /proc/1/fd/1 2>> /proc/1/fd/2
EOF

chmod 0644 /etc/cron.d/ai-blog-crawler

echo "Crawler cron configured: ${CRON_SCHEDULE}"
echo "Crawler timezone configured: ${TZ_VALUE}"
echo "Crawler import target: ${IMPORT_URL}"
wait_for_app

echo "Running initial crawler job before starting cron"
if /usr/local/bin/run-crawler.sh; then
  echo "Initial crawler job completed"
else
  echo "Initial crawler job failed; cron will continue running" >&2
fi

exec cron -f
