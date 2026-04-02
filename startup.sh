#!/usr/bin/env sh
set -eu

enable_crawler="${ENABLE_CRAWLER:-}"

if [ -z "$enable_crawler" ] && [ -f .env.production ]; then
  enable_crawler="$(
    awk '
      /^[[:space:]]*(#|$)/ { next }
      /^[[:space:]]*ENABLE_CRAWLER[[:space:]]*=/ {
        value = substr($0, index($0, "=") + 1)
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
  )"
fi

if [ "${enable_crawler:-false}" = "true" ]; then
  docker compose --env-file .env.production --profile crawler up -d --build
else
  docker compose --env-file .env.production up -d --build
fi
