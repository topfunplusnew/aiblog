#!/usr/bin/env sh
set -eu

CRON_SCHEDULE="${CRON_SCHEDULE:-0 * * * *}"
QUERY="${QUERY:-ai}"
SUBTYPE="${SUBTYPE:-news}"
BASIS="${BASIS:-time}"
DETAIL_COUNT="${DETAIL_COUNT:-5}"
MAX_PAGES="${MAX_PAGES:-10}"
LIMIT="${LIMIT:-10}"
IMPORT_URL="${IMPORT_URL:-http://app:3000/api/ingest/tmtpost}"
BOT_TOKEN="${BOT_TOKEN:-}"
LOG_FILE="${LOG_FILE:-/var/log/crawler/cron.log}"

if [ -z "${BOT_TOKEN}" ]; then
  echo "BOT_TOKEN is required for crawler service" >&2
  exit 1
fi

cat >/etc/ai-blog-crawler.env <<EOF
QUERY='${QUERY}'
SUBTYPE='${SUBTYPE}'
BASIS='${BASIS}'
DETAIL_COUNT='${DETAIL_COUNT}'
MAX_PAGES='${MAX_PAGES}'
LIMIT='${LIMIT}'
IMPORT_URL='${IMPORT_URL}'
BOT_TOKEN='${BOT_TOKEN}'
LOG_FILE='${LOG_FILE}'
EOF

touch "${LOG_FILE}"

cat >/etc/cron.d/ai-blog-crawler <<EOF
SHELL=/bin/sh
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
${CRON_SCHEDULE} root /usr/local/bin/run-crawler.sh >> ${LOG_FILE} 2>&1
EOF

chmod 0644 /etc/cron.d/ai-blog-crawler
crontab /etc/cron.d/ai-blog-crawler

echo "Crawler cron configured: ${CRON_SCHEDULE}"
echo "Crawler import target: ${IMPORT_URL}"

exec cron -f
