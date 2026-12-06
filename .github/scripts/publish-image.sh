#!/usr/bin/env bash
set -euo pipefail

source "$(dirname "${BASH_SOURCE[0]}")/ghcr.sh"

image=ghcr.io/penny-labs/pennyos-app
commit=$(git rev-parse HEAD)
tag="sha-$commit"
digest=$(ghcr_tag_digest pennyos-app "$tag")
work_dir=$(mktemp -d)
trap 'rm -rf "$work_dir"' EXIT

if [[ -z "$digest" ]]; then
  docker buildx build --platform linux/amd64,linux/arm64 --push \
    --label "org.opencontainers.image.source=https://github.com/Penny-Labs/pennyos-app" \
    --label "org.opencontainers.image.revision=$commit" \
    --tag "$image:$tag" --metadata-file "$work_dir/image.json" .
  digest=$(jq -er '."containerimage.digest" | select(test("^sha256:[0-9a-f]{64}$"))' "$work_dir/image.json")
else
  printf 'Reusing %s:%s at %s\n' "$image" "$tag" "$digest"
fi

reference="$image@$digest"
tag_digest=$(docker buildx imagetools inspect "$image:$tag" --format '{{.Manifest.Digest}}')
if [[ "$tag_digest" != "$digest" ]]; then
  printf 'Tag %s resolved to %s, expected %s\n' "$tag" "$tag_digest" "$digest" >&2
  exit 1
fi
docker buildx imagetools inspect --raw "$reference" | jq -e '
  [.manifests[] | select(.platform.os == "linux") | .platform.architecture]
  | sort == ["amd64", "arm64"]
' > /dev/null

smoke_image() (
  local platform=$1 container address response revision user_id
  container=$(docker run --detach --pull always --platform "$platform" \
    --publish 127.0.0.1::3000 "$reference")
  trap 'docker rm --force "$container" >/dev/null' EXIT

  address=$(docker port "$container" 3000/tcp)
  response=$(curl --noproxy '*' --fail --silent --show-error \
    --retry 10 --retry-delay 1 --retry-all-errors --max-time 3 \
    --write-out '\n%{http_code}' "http://$address/healthz")
  [[ "$response" == $'OK\n200' ]]
  revision=$(docker inspect --format '{{ index .Config.Labels "org.opencontainers.image.revision" }}' "$container")
  [[ "$revision" == "$commit" ]]
  user_id=$(docker exec "$container" node -p 'process.getuid()')
  (( user_id > 0 ))
  printf '%s returned HTTP 200 OK as UID %s\n' "$platform" "$user_id"
)

smoke_image linux/amd64
smoke_image linux/arm64

{
  printf '### Published PennyOS UI image\n\n'
  printf -- '- Tag `%s:%s`\n' "$image" "$tag"
  printf -- '- Verified image index `%s`\n' "$reference"
} >> "$GITHUB_STEP_SUMMARY"
