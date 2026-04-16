#!/usr/bin/env sh
set -eu

CRON_SCHEDULE="${CRON_SCHEDULE:-${TIDENEWS_CRAWLER_CRON_SCHEDULE:-0 * * * *}}"
QUERY="${QUERY:-${TIDENEWS_CRAWLER_QUERY:-ai}}"
PAGE_START="${PAGE_START:-${TIDENEWS_CRAWLER_PAGE_START:-1}}"
PAGE_SIZE="${PAGE_SIZE:-${TIDENEWS_CRAWLER_PAGE_SIZE:-9}}"
SORT_BY="${SORT_BY:-${TIDENEWS_CRAWLER_SORT_BY:-0}}"
DETAIL_COUNT="${DETAIL_COUNT:-${TIDENEWS_CRAWLER_DETAIL_COUNT:-5}}"
MAX_PAGES="${MAX_PAGES:-${TIDENEWS_CRAWLER_MAX_PAGES:-10}}"
LIMIT="${LIMIT:-${TIDENEWS_CRAWLER_LIMIT:-10}}"
IMPORT_URL="${IMPORT_URL:-${TIDENEWS_CRAWLER_IMPORT_URL:-http://app:3000/api/ingest/tidenews}}"
IMPORT_TIMEOUT="${IMPORT_TIMEOUT:-${TIDENEWS_CRAWLER_IMPORT_TIMEOUT:-600}}"
BOT_TOKEN="${BOT_TOKEN:-${TIDENEWS_CRAWLER_BOT_TOKEN:-}}"
LOG_FILE="${LOG_FILE:-${TIDENEWS_CRAWLER_LOG_FILE:-/var/log/crawler/tidenews-cron.log}}"
TZ_VALUE="${TZ:-${TIDENEWS_CRAWLER_TZ:-UTC}}"
APP_READY_URL="${APP_READY_URL:-$(printf '%s' "${IMPORT_URL}" | sed 's#^\(https\{0,1\}://[^/]*\).*$#\1/api/articles?limit=1#')}"

if [ -z "${BOT_TOKEN}" ]; then
  echo "BOT_TOKEN is required for Tide News crawler service" >&2
  exit 1
fi

if [ -f "/usr/share/zoneinfo/${TZ_VALUE}" ]; then
  ln -snf "/usr/share/zoneinfo/${TZ_VALUE}" /etc/localtime
  printf '%s\n' "${TZ_VALUE}" >/etc/timezone
fi

export TZ="${TZ_VALUE}"

wait_for_app() {
  echo "Tide News crawler waiting for app readiness: ${APP_READY_URL}"

  while true; do
    if curl --silent --show-error --fail --max-time 5 "${APP_READY_URL}" >/dev/null; then
      echo "App is ready"
      return 0
    fi

    sleep 2
  done
}

cat >/etc/ai-blog-tidenews-crawler.env <<EOF
QUERY='${QUERY}'
PAGE_START='${PAGE_START}'
PAGE_SIZE='${PAGE_SIZE}'
SORT_BY='${SORT_BY}'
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

cat >/etc/cron.d/ai-blog-tidenews-crawler <<EOF
SHELL=/bin/sh
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
TZ=${TZ_VALUE}
CRON_TZ=${TZ_VALUE}
${CRON_SCHEDULE} root /usr/local/bin/run-crawler-tidenews.sh >> /proc/1/fd/1 2>> /proc/1/fd/2
EOF

chmod 0644 /etc/cron.d/ai-blog-tidenews-crawler

echo "Tide News crawler cron configured: ${CRON_SCHEDULE}"
echo "Tide News crawler timezone configured: ${TZ_VALUE}"
echo "Tide News crawler import target: ${IMPORT_URL}"
wait_for_app

echo "Running initial Tide News crawler job before starting cron"
if /usr/local/bin/run-crawler-tidenews.sh; then
  echo "Initial Tide News crawler job completed"
else
  echo "Initial Tide News crawler job failed; cron will continue running" >&2
fi

exec cron -f
