#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

make -C ../pennyos-api build
yarn build

# Always start an isolated PostgreSQL instance. Never read the development
# database URL, key, Compose project or saved credentials for these tests.
owner_password=$(openssl rand -hex 24)
runtime_password=$(openssl rand -hex 24)
database=$(POSTGRES_PASSWORD="$owner_password" docker run --detach --rm \
  --label pennyos-test=paired --publish 127.0.0.1::5432 \
  --env POSTGRES_PASSWORD --env POSTGRES_DB=pennyos postgres:18.7)
cleanup() {
  docker stop "$database" >/dev/null
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
for ((attempt = 0; attempt < 60; attempt++)); do
  if docker exec "$database" pg_isready -h 127.0.0.1 -U postgres -d pennyos >/dev/null; then break; fi
  sleep 1
done
docker exec "$database" createdb -U postgres restored
host=$(docker port "$database" 5432/tcp)
owner="postgres://postgres:$owner_password@$host/pennyos?sslmode=disable"
runtime="postgres://pennyos_runtime:$runtime_password@$host"
api=../pennyos-api/bin/pennyos-api
printf '%s\n' "$runtime_password" | PENNYOS_DATABASE_URL="$owner" "$api" migrate provision-runtime
PENNYOS_DATABASE_URL="$owner" "$api" migrate up

export PENNYOS_PAIRED_POSTGRES="$database"
export PENNYOS_TEST_RUNTIME_DATABASE_URL="$runtime/pennyos?sslmode=disable"
export PENNYOS_TEST_RESTORE_DATABASE_URL="$runtime/restored?sslmode=disable"
PENNYOS_SECRET_KEY=$(openssl rand -hex 32)
export PENNYOS_SECRET_KEY
yarn test:live "$@"
