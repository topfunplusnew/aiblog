#!/usr/bin/env sh
set -eu

. /etc/ai-blog-tidenews-crawler.env

if [ -n "${LOG_FILE:-}" ]; then
  mkdir -p "$(dirname "${LOG_FILE}")"
  log_pipe="$(mktemp -u /tmp/ai-blog-tidenews-crawler-log.XXXXXX)"
  mkfifo "${log_pipe}"
  tee -a "${LOG_FILE}" <"${log_pipe}" &
  trap 'rm -f "${log_pipe}"' EXIT HUP INT TERM
  exec >"${log_pipe}" 2>&1
fi

echo "[$(date -Iseconds)] Starting Tide News crawler run"

python3 /app/spider/tidenews_search_posts.py \
  --query "${QUERY}" \
  --page-start "${PAGE_START}" \
  --page-size "${PAGE_SIZE}" \
  --sort-by "${SORT_BY}" \
  --limit "${LIMIT}" \
  --max-pages "${MAX_PAGES}" \
  --detail-count "${DETAIL_COUNT}" \
  --import-url "${IMPORT_URL}" \
  --import-timeout "${IMPORT_TIMEOUT}" \
  --bot-token "${BOT_TOKEN}"

echo "[$(date -Iseconds)] Tide News crawler run completed"
