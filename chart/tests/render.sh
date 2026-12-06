#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/../.."
work_dir=$(mktemp -d)
trap 'rm -rf "$work_dir"' EXIT
override=chart/examples/httproute-values.yaml

helm lint chart/ --strict
helm lint chart/ --strict --values "$override"
helm template ui chart/ > "$work_dir/default.yaml"
helm template ui-review chart/ --namespace pennyos-review --values "$override" > "$work_dir/override.yaml"
helm template ui-review chart/ --values "$override" --set httpRoute.enabled=false > "$work_dir/disabled.yaml"

for manifest in default disabled; do
  if grep -q '^kind: HTTPRoute$' "$work_dir/$manifest.yaml"; then
    printf 'Unexpected HTTPRoute in %s render\n' "$manifest" >&2
    exit 1
  fi
done

grep -q 'image: "pennyos-ui:local"' "$work_dir/default.yaml"
grep -q '^kind: HTTPRoute$' "$work_dir/override.yaml"
grep -q 'name: ui-review-pennyos-ui' "$work_dir/override.yaml"
grep -q 'image: "registry.example.test/pennyos-ui@sha256:' "$work_dir/override.yaml"
grep -q 'name: registry-credentials' "$work_dir/override.yaml"
grep -q 'replicas: 2' "$work_dir/override.yaml"
grep -q 'cpu: 25m' "$work_dir/override.yaml"
grep -q 'periodSeconds: 15' "$work_dir/override.yaml"
grep -q 'timeoutSeconds: 3' "$work_dir/override.yaml"
grep -q 'port: 8080' "$work_dir/override.yaml"
grep -q 'name: NUXT_API_BASE_URL' "$work_dir/override.yaml"
grep -q 'name: pennyos-ui-config' "$work_dir/override.yaml"

helm package chart/ --destination "$work_dir"
