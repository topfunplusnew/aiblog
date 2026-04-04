# Docker Deployment

## Overview

This project is deployed with GitHub Actions using this flow:

1. Push code to `stage`
2. GitHub Actions builds the Docker image
3. The image is pushed to `ghcr.io`
4. Actions connects to your server over SSH
5. The server pulls the new image and restarts the container with Docker Compose

The SQLite database is persisted on the server in `DEPLOY_PATH/data`.
On first startup, the app bootstraps the SQLite schema and creates the default admin account if the database is empty.

## Tracked deployment files

- `Dockerfile`
- `docker-compose.yaml`
- `docker-compose.prod.yml`
- `.env.production.example`
- `.github/workflows/deploy.yml`

## Server requirements

Install these on the server first:

- Docker
- Docker Compose plugin (`docker compose`)

The deploy user also needs permission to run Docker.

## Environment file

Use `.env.production.example` as the template for the production env content.

Recommended production content:

```env
NODE_ENV=production
HOSTNAME=0.0.0.0
PORT=3000
APP_PORT=3000
JWT_SECRET=replace-with-a-long-random-secret
NEXT_SERVER_ACTIONS_ENCRYPTION_KEY=replace-with-a-long-random-32-byte-secret
NEXT_TELEMETRY_DISABLED=1
ADMIN_USERNAME=xsadmin
ADMIN_EMAIL=admin@xinshang.com
ADMIN_PASSWORD=replace-with-a-strong-password
IMAGE_NAME=ghcr.io/your-github-username/ai-blog
IMAGE_TAG=latest
ENABLE_CRAWLER=false
CRAWLER_IMAGE_NAME=ghcr.io/your-github-username/ai-blog-crawler
CRAWLER_IMAGE_TAG=latest
CRAWLER_BOT_TOKEN=
CRAWLER_IMPORT_URL=http://app:3000/api/ingest/tmtpost
CRAWLER_CRON_SCHEDULE=0 * * * *
CRAWLER_QUERY=ai
CRAWLER_SUBTYPE=news
CRAWLER_BASIS=time
CRAWLER_DETAIL_COUNT=5
CRAWLER_MAX_PAGES=10
CRAWLER_LIMIT=10
```

Do not commit the real `.env.production`. Put the full env content into the GitHub secret `APP_ENV_FILE`.

`docker-compose.yaml` is for local `docker compose up --build`.
`docker-compose.prod.yml` is for server deployment.

The crawler is optional and runs under the compose profile `crawler`. When enabled, it runs one crawl immediately on container startup, then continues on cron inside a separate container and posts scraped content to `http://app:3000/api/ingest/tmtpost`.

## Required GitHub secrets

### SSH secrets

- `SSH_HOST`: your server IP or domain
- `SSH_PORT`: usually `22`
- `SSH_USER`: the SSH login user
- `SSH_PRIVATE_KEY`: the private key used by GitHub Actions to connect to the server
- `DEPLOY_PATH`: absolute path on the server, for example `/opt/ai-blog`

### Registry secrets

- `GHCR_USERNAME`: your GitHub username
- `GHCR_TOKEN`: a GitHub personal access token with at least `read:packages`

### App config secret

- `APP_ENV_FILE`: the full multi-line contents of the production env file
- `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`: the same stable encryption key used at image build time for Next.js Server Actions

## Recommended server bootstrap

Run this once on the server:

```bash
sudo mkdir -p /opt/ai-blog/data
sudo chown -R $USER:$USER /opt/ai-blog
docker login ghcr.io
```

If your SSH user cannot run Docker, add it to the docker group and re-login.

## First deployment

1. Add all GitHub secrets
2. Push this repository to GitHub
3. Push to `stage` or manually run the `Deploy` workflow
4. Visit `http://your-server-ip:3000`

## Enable the scheduled crawler

1. Log in as admin and call `POST /api/auth/bot-token` to create a dedicated bot token
2. Put that token into `CRAWLER_BOT_TOKEN`
3. Set `ENABLE_CRAWLER=true`
4. Adjust `CRAWLER_CRON_SCHEDULE` if needed

With the local helper script this becomes:

```bash
ENABLE_CRAWLER=true ./startup.sh
```

## Notes

- The workflow tags images with both `latest` and the commit SHA
- The server deploys the SHA tag for deterministic releases
- `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` must stay stable across builds. If it changes, browsers with an older page bundle can hit `Failed to find Server Action "x"` after a deployment.
- SQLite data is stored outside the container in `./data`
- The app creates tables automatically on first boot, but `scripts/init-db.js` still resets the database locally when you need a clean rebuild
- If you use the crawler in production, make sure outbound access to `www.tmtpost.com` and `api.tmtpost.com` is allowed
