#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

make -C ../pennyos-api build
yarn build

# Always start an isolated PostgreSQL instance. Never read the development
# database URL, key, Compose project or saved credentials for these tests.
database=
cleanup() {
  if [[ -n "$database" ]]; then
    docker stop "$database" >/dev/null
    database=
  fi
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

start_database() {
  local owner_password runtime_password owner host runtime api attempt
  owner_password=$(openssl rand -hex 24)
  runtime_password=$(openssl rand -hex 24)
  database=$(POSTGRES_PASSWORD="$owner_password" docker run --detach --rm \
    --label pennyos-test=paired --publish 127.0.0.1::5432 \
    --env POSTGRES_PASSWORD --env POSTGRES_DB=pennyos postgres:18.7)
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
}

start_database
# All browser requests reach the API from one loopback address. Enrollment
# and login alone use four authentication requests per case. Run large suites
# in fresh databases to keep the normal address limit, including for tests
# that also change credentials, recover accounts or enroll a second user.
for option in "$@"; do
  case "$option" in
    --list|--shard|--shard=*) yarn test:live "$@"; exit ;;
  esac
done
count=$(yarn test:live --list "$@" --reporter=list | awk '/^Total: [0-9]+ / { print $2 }')
if [[ ! "$count" =~ ^[0-9]+$ ]]; then
  echo "Could not count the selected Playwright tests." >&2
  exit 1
fi
if (( count <= 12 )); then
  yarn test:live "$@"
  exit
fi

groups=$(( (count + 11) / 12 ))
for ((index = 1; index <= groups; index++)); do
  if (( index > 1 )); then
    cleanup
    start_database
  fi
  echo "Paired group $index of $groups ($count selected in total)"
  # Balance groups by test, including files with many statements. Keep
  # execution serial so every group uses the same loopback ports.
  yarn test:live "$@" --fully-parallel --workers=1 --shard="$index/$groups"
done
