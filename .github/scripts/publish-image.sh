#!/usr/bin/env bash
set -euo pipefail

source "$(dirname "${BASH_SOURCE[0]}")/ghcr.sh"

image=ghcr.io/penny-labs/pennyos-app
commit=$(git rev-parse HEAD)
tag="sha-$commit"
digest=${EXISTING_DIGEST:-}
current_digest=$(ghcr_tag_digest pennyos-app "$tag")
if [[ "$current_digest" != "$digest" ]]; then
  printf 'The tag %s changed during this run. Rerun UI CI to verify the current index.\n' "$tag" >&2
  exit 1
fi

if [[ -z "$digest" ]]; then
  read -r amd64_digest < "$RUNNER_TEMP/image-digests/image-digest-amd64.txt"
  read -r arm64_digest < "$RUNNER_TEMP/image-digests/image-digest-arm64.txt"
  [[ "$amd64_digest" =~ ^sha256:[0-9a-f]{64}$ && "$arm64_digest" =~ ^sha256:[0-9a-f]{64}$ ]]
  docker buildx imagetools create --tag "$image:$tag" \
    "$image@$amd64_digest" "$image@$arm64_digest"
  digest=$(docker buildx imagetools inspect "$image:$tag" --format '{{.Manifest.Digest}}')
  [[ "$digest" =~ ^sha256:[0-9a-f]{64}$ ]]
else
  printf 'Reusing %s:%s at %s\n' "$image" "$tag" "$digest"
fi

reference="$image@$digest"
docker buildx imagetools inspect --raw "$reference" | jq -e '
  [.manifests[] | select(.platform.os == "linux") | .platform.architecture]
  | sort == ["amd64", "arm64"]
' > /dev/null

{
  printf '### Published PennyOS UI image\n\n'
  printf -- '- Tag `%s:%s`\n' "$image" "$tag"
  printf -- '- Verified image index `%s`\n' "$reference"
} >> "$GITHUB_STEP_SUMMARY"
