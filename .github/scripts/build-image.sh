#!/usr/bin/env bash
set -euo pipefail

mode=$1
case "$ARCH" in
  amd64) node_arch=x64 ;;
  arm64) node_arch=arm64 ;;
  *) printf 'Unsupported image architecture %s\n' "$ARCH" >&2; exit 1 ;;
esac

image=ghcr.io/penny-labs/pennyos-app
commit=$(git rev-parse HEAD)
platform="linux/$ARCH"
labels=(
  --label "org.opencontainers.image.source=https://github.com/Penny-Labs/pennyos-app"
  --label "org.opencontainers.image.revision=$commit"
)
pull=always
case "$mode" in
  validate)
    reference="pennyos-ui:ci-$ARCH"
    docker build --platform "$platform" --tag "$reference" "${labels[@]}" .
    pull=never
    ;;
  publish)
    digest=${EXISTING_DIGEST:-}
    if [[ -z "$digest" ]]; then
      metadata="$RUNNER_TEMP/image-$ARCH.json"
      docker buildx build --platform "$platform" --provenance=false "${labels[@]}" \
        --output "type=image,name=$image,push-by-digest=true,name-canonical=true,push=true" \
        --metadata-file "$metadata" .
      digest=$(jq -er '."containerimage.digest" | select(test("^sha256:[0-9a-f]{64}$"))' "$metadata")
      printf '%s\n' "$digest" > "$RUNNER_TEMP/image-digest-$ARCH.txt"
    fi
    reference="$image@$digest"
    ;;
  *) printf 'Unsupported build mode %s\n' "$mode" >&2; exit 1 ;;
esac

container=$(docker run --detach --pull "$pull" --platform "$platform" \
  --publish 127.0.0.1::3000 "$reference")
trap 'docker rm --force "$container" >/dev/null' EXIT

address=$(docker port "$container" 3000/tcp)
response=$(curl --noproxy '*' --fail --silent --show-error \
  --retry 10 --retry-delay 1 --retry-all-errors --max-time 3 \
  --write-out '\n%{http_code}' "http://$address/healthz")
[[ "$response" == $'OK\n200' ]]
revision=$(docker inspect --format '{{ index .Config.Labels "org.opencontainers.image.revision" }}' "$container")
[[ "$revision" == "$commit" ]]
read -r actual_arch user_id <<< "$(docker exec "$container" node -p 'process.arch + " " + process.getuid()')"
[[ "$actual_arch" == "$node_arch" ]]
(( user_id > 0 ))
printf '%s returned HTTP 200 OK as UID %s\n' "$platform" "$user_id"
