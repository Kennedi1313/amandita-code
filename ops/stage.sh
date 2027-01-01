#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
if [ ! -f .env.stage ]; then
  umask 077
  (
    set -C
    {
      printf 'POSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 24)"
      printf 'JWT_SECRET=%s\n' "$(openssl rand -hex 64)"
      printf 'PLATFORM_ADMIN_ACCESS_TOKEN=%s\n' "$(openssl rand -hex 32)"
      grep '^GOOGLE_CLIENT_ID=' .env || true
      echo 'SAAS_BASE_DOMAIN=localhost'
      echo 'CORS_ALLOWED_ORIGINS=http://localhost:5174,http://localhost:4173,http://localhost:4174,http://localhost:3000,http://*.localhost:3000'
    } > .env.stage
  )
fi
exec docker compose --project-name kizi-stage --env-file .env.stage \
  -f docker-compose.yml -f compose.stage.yml "$@"
