#!/usr/bin/env bash
set -euo pipefail

source "$(dirname "${BASH_SOURCE[0]}")/ghcr.sh"

if [[ ! ${GITHUB_REF_NAME:-} =~ ^chart-v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$ ]]; then
  printf 'Use a chart-vX.Y.Z release tag, such as chart-v0.1.0.\n' >&2
  exit 1
fi
version=${GITHUB_REF_NAME#chart-v}
chart_version=$(yq -r '.version' chart/Chart.yaml)
if [[ $(yq -r '.name' chart/Chart.yaml) != pennyos-ui || "$chart_version" != "$version" ]]; then
  printf 'Expected chart/Chart.yaml to name pennyos-ui at version %s. Found version %s.\n' "$version" "$chart_version" >&2
  exit 1
fi

commit=$(git rev-parse HEAD)
if ! git merge-base --is-ancestor "$commit" refs/remotes/origin/main; then
  printf 'Tag a commit that is already on main.\n' >&2
  exit 1
fi
runs=$(gh run list --repo "$GITHUB_REPOSITORY" --workflow ci.yml --branch main \
  --event push --commit "$commit" --limit 1 --json status,conclusion)
if ! jq -e '.[0] | .status == "completed" and .conclusion == "success"' <<< "$runs" >/dev/null; then
  printf 'UI CI must pass on main for %s. Rerun this chart workflow after that publish succeeds.\n' "$commit" >&2
  exit 1
fi

image=ghcr.io/penny-labs/pennyos-app
tag="sha-$commit"
image_digest=$(ghcr_tag_digest pennyos-app "$tag")
if [[ -z "$image_digest" ]]; then
  printf 'Could not find %s:%s. Verify the image publish and rerun this chart workflow.\n' "$image" "$tag" >&2
  exit 1
fi

bash chart/tests/render.sh
work_dir=$(mktemp -d)
trap 'rm -rf "$work_dir"' EXIT
chart_namespace=oci://ghcr.io/penny-labs/charts
chart_ref="$chart_namespace/pennyos-ui"
chart_archive="pennyos-ui-$version.tgz"
chart_digest=$(ghcr_tag_digest charts%2Fpennyos-ui "$version")

printf '%s\n' "$GH_TOKEN" | helm registry login ghcr.io --username "$GITHUB_ACTOR" --password-stdin

verify_chart() {
  local archive=$1
  helm show chart "$archive" | CHART_VERSION="$version" IMAGE_TAG="$tag" yq -e '
    .name == "pennyos-ui" and .version == strenv(CHART_VERSION) and .appVersion == strenv(IMAGE_TAG)
  ' >/dev/null || return 1
  helm template ui "$archive" | IMAGE_REF="$image@$image_digest" yq -e '
    select(.kind == "Deployment") | .spec.template.spec.containers[0].image == strenv(IMAGE_REF)
  ' >/dev/null
}

if [[ -z "$chart_digest" ]]; then
  cp -R chart "$work_dir/chart"
  IMAGE_REPOSITORY="$image" IMAGE_TAG="$tag" IMAGE_DIGEST="$image_digest" yq -i '
    .image.repository = strenv(IMAGE_REPOSITORY)
    | .image.tag = strenv(IMAGE_TAG)
    | .image.digest = strenv(IMAGE_DIGEST)
  ' "$work_dir/chart/values.yaml"
  helm package "$work_dir/chart" --app-version "$tag" --destination "$work_dir"
  verify_chart "$work_dir/$chart_archive"
  pushed=$(helm push "$work_dir/$chart_archive" "$chart_namespace" 2>&1) || {
    printf '%s\n' "$pushed" >&2
    exit 1
  }
  printf '%s\n' "$pushed"
  chart_digest=$(awk '$1 == "Digest:" { print $2 }' <<< "$pushed")
  [[ "$chart_digest" =~ ^sha256:[0-9a-f]{64}$ ]]
fi

mkdir "$work_dir/pulled"
pulled=$(helm pull "$chart_ref" --version "$version" --destination "$work_dir/pulled" 2>&1) || {
  printf '%s\n' "$pulled" >&2
  exit 1
}
printf '%s\n' "$pulled"
pulled_digest=$(awk '$1 == "Digest:" { print $2 }' <<< "$pulled")
if [[ "$pulled_digest" != "$chart_digest" ]] || ! verify_chart "$work_dir/pulled/$chart_archive"; then
  printf 'Chart %s conflicts with the requested revision or digest. Use a new chart version for changed content.\n' "$version" >&2
  exit 1
fi

{
  printf '### Published PennyOS UI chart\n\n'
  printf -- '- Chart `%s` version `%s`\n' "$chart_ref" "$version"
  printf -- '- Chart digest `%s`\n' "$chart_digest"
  printf -- '- Default image `%s@%s`\n' "$image" "$image_digest"
} >> "$GITHUB_STEP_SUMMARY"
