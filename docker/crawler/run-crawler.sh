#!/usr/bin/env sh
set -eu

. /etc/ai-blog-crawler.env

if [ -n "${LOG_FILE:-}" ]; then
  mkdir -p "$(dirname "${LOG_FILE}")"
  log_pipe="$(mktemp -u /tmp/ai-blog-crawler-log.XXXXXX)"
  mkfifo "${log_pipe}"
  tee -a "${LOG_FILE}" <"${log_pipe}" &
  trap 'rm -f "${log_pipe}"' EXIT HUP INT TERM
  exec >"${log_pipe}" 2>&1
fi

echo "[$(date -Iseconds)] Starting crawler run"

python3 /app/spider/tmtpost_search_ids.py \
  --query "${QUERY}" \
  --subtype "${SUBTYPE}" \
  --basis "${BASIS}" \
  --limit "${LIMIT}" \
  --max-pages "${MAX_PAGES}" \
  --detail-count "${DETAIL_COUNT}" \
  --import-url "${IMPORT_URL}" \
  --import-timeout "${IMPORT_TIMEOUT}" \
  --bot-token "${BOT_TOKEN}"

echo "[$(date -Iseconds)] Crawler run completed"
