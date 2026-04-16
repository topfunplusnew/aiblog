#!/usr/bin/env sh
set -eu

read_env_value() {
  key="$1"

  if [ ! -f .env.production ]; then
    return 0
  fi

  awk -v key="$key" '
      /^[[:space:]]*(#|$)/ { next }
      {
        line = $0
        eq = index(line, "=")
        if (eq == 0) {
          next
        }

        name = substr(line, 1, eq - 1)
        gsub(/^[[:space:]]+|[[:space:]]+$/, "", name)
        if (name != key) {
          next
        }

        value = substr(line, eq + 1)
        sub(/\r$/, "", value)
        sub(/[[:space:]]+#.*$/, "", value)
        gsub(/^[[:space:]]+|[[:space:]]+$/, "", value)
        if (value ~ /^".*"$/) {
          sub(/^"/, "", value)
          sub(/"$/, "", value)
        } else if (value ~ /^'\''.*'\''$/) {
          sub(/^'\''/, "", value)
          sub(/'\''$/, "", value)
        }
        print value
        exit
      }
    ' ./.env.production
}

enable_crawler="${ENABLE_CRAWLER:-}"
enable_geekpark_crawler="${ENABLE_GEEKPARK_CRAWLER:-}"
enable_tidenews_crawler="${ENABLE_TIDENEWS_CRAWLER:-}"

if [ -z "$enable_crawler" ]; then
  enable_crawler="$(read_env_value ENABLE_CRAWLER)"
fi

if [ -z "$enable_geekpark_crawler" ]; then
  enable_geekpark_crawler="$(read_env_value ENABLE_GEEKPARK_CRAWLER)"
fi

if [ -z "$enable_tidenews_crawler" ]; then
  enable_tidenews_crawler="$(read_env_value ENABLE_TIDENEWS_CRAWLER)"
fi

set -- docker compose --env-file .env.production

if [ "${enable_crawler:-false}" = "true" ]; then
  set -- "$@" --profile crawler
fi

if [ "${enable_geekpark_crawler:-false}" = "true" ]; then
  set -- "$@" --profile crawler-geekpark
fi

if [ "${enable_tidenews_crawler:-false}" = "true" ]; then
  set -- "$@" --profile crawler-tidenews
fi

set -- "$@" up -d --build
"$@"
