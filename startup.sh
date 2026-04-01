#!/usr/bin/env sh
set -eu

docker compose --env-file .env.production up -d --build
