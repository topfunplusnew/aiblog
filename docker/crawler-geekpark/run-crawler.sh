#!/usr/bin/env sh
set -eu

. /etc/ai-blog-geekpark-crawler.env

if [ -n "${LOG_FILE:-}" ]; then
  mkdir -p "$(dirname "${LOG_FILE}")"
  log_pipe="$(mktemp -u /tmp/ai-blog-geekpark-crawler-log.XXXXXX)"
  mkfifo "${log_pipe}"
  tee -a "${LOG_FILE}" <"${log_pipe}" &
  trap 'rm -f "${log_pipe}"' EXIT HUP INT TERM
  exec >"${log_pipe}" 2>&1
fi

echo "[$(date -Iseconds)] Starting GeekPark crawler run"

python3 /app/spider/geekpark_search_posts.py \
  --query "${QUERY}" \
  --page-start "${PAGE_START}" \
  --limit "${LIMIT}" \
  --max-pages "${MAX_PAGES}" \
  --detail-count "${DETAIL_COUNT}" \
  --import-url "${IMPORT_URL}" \
  --import-timeout "${IMPORT_TIMEOUT}" \
  --bot-token "${BOT_TOKEN}"

echo "[$(date -Iseconds)] GeekPark crawler run completed"
