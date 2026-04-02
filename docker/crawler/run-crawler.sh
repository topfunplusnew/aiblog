#!/usr/bin/env sh
set -eu

. /etc/ai-blog-crawler.env

echo "[$(date -Iseconds)] Starting crawler run"

python3 /app/spider/tmtpost_search_ids.py \
  --query "${QUERY}" \
  --subtype "${SUBTYPE}" \
  --basis "${BASIS}" \
  --limit "${LIMIT}" \
  --max-pages "${MAX_PAGES}" \
  --detail-count "${DETAIL_COUNT}" \
  --import-url "${IMPORT_URL}" \
  --bot-token "${BOT_TOKEN}"

echo "[$(date -Iseconds)] Crawler run completed"
