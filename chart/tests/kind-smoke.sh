#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/../.."
api_checkout=${PENNYOS_API_CHECKOUT:-../pennyos-api}
api_revision=$(git -C "$api_checkout" rev-parse HEAD)
work_dir=$(mktemp -d "${TMPDIR:-/tmp}/pennyos-ui-kind-XXXXXXXX")
cluster=$(printf '%s' "${work_dir##*/}" | tr '[:upper:]' '[:lower:]')
namespace=pennyos-smoke
ui_image="pennyos-ui:$cluster"
api_image="pennyos-api:$cluster"
api_origin="http://pennyos-api.$namespace.svc.cluster.local:8080"
forward_pid=
cluster_started=false
export KUBECONFIG="$work_dir/kubeconfig"
export KIND_EXPERIMENTAL_PROVIDER=docker

cleanup() {
  local result=$?
  if (( result != 0 )) && [[ -s "$KUBECONFIG" ]]; then
    kubectl --request-timeout=5s get pods -A -o wide || true
    kubectl --request-timeout=5s -n "$namespace" get events --sort-by=.lastTimestamp || true
  fi
  if [[ -n "$forward_pid" ]]; then
    kill "$forward_pid" 2>/dev/null || true
    wait "$forward_pid" 2>/dev/null || true
  fi
  if [[ "$cluster_started" == true ]]; then
    kind delete cluster --name "$cluster" --kubeconfig "$KUBECONFIG" || result=1
  fi
  docker image rm "$ui_image" "$api_image" >/dev/null 2>&1 || true
  rm -rf "$work_dir"
  exit "$result"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

through_gateway() {
  curl --noproxy '*' --silent --show-error --fail --max-time 5 -H 'Host: localhost' "$gateway_url$1"
}

expect_api_status() {
  local expected=$1 attempt response
  for ((attempt = 0; attempt < 20; attempt++)); do
    response=$(through_gateway /api/status) || response=
    if [[ "$response" == '{"status":"'"$expected"'"}' ]]; then
      printf 'UI API status is %s\n' "$expected"
      return
    fi
    sleep 1
  done
  printf 'Expected UI API status %s, received %s\n' "$expected" "$response" >&2
  return 1
}

printf 'Building PennyOS API at %s\n' "$api_revision"
docker build --tag "$ui_image" .
docker build --tag "$api_image" "$api_checkout"
cluster_started=true
kind create cluster --name "$cluster" --kubeconfig "$KUBECONFIG" --wait 2m \
  --image kindest/node:v1.36.4@sha256:099e049362a1526b2db71494e1947aae99bd16290d7c895f2b7ea312e3cbfaed
kind load docker-image "$ui_image" "$api_image" --name "$cluster"

kubectl create namespace "$namespace"
kubectl config set-context --current --namespace="$namespace"
kubectl run postgres --image=postgres:18.7 --port=5432 \
  --env=POSTGRES_DB=pennyos --env=POSTGRES_USER=pennyos --env=POSTGRES_PASSWORD=pennyos_kind
kubectl expose pod postgres --port=5432
kubectl create secret generic pennyos-migrator \
  --from-literal='PENNYOS_DATABASE_URL=postgres://pennyos:pennyos_kind@postgres:5432/pennyos?sslmode=disable'
kubectl create secret generic pennyos-postgres \
  --from-literal='PENNYOS_DATABASE_URL=postgres://pennyos_runtime:pennyos_runtime_kind@postgres:5432/pennyos?sslmode=disable' \
  --from-literal="PENNYOS_SECRET_KEY=$(openssl rand -hex 32)"
kubectl create secret generic pennyos-ui-config --from-literal="api-url=$api_origin"

helm install eg oci://docker.io/envoyproxy/gateway-helm --version v1.10.0 \
  --namespace envoy-gateway-system --create-namespace
kubectl -n envoy-gateway-system rollout status deployment/envoy-gateway --timeout=3m
kubectl apply -f chart/tests/gateway.yaml

kubectl wait pod/postgres --for=condition=Ready --timeout=2m
kubectl exec postgres -- sh -ec '
  for attempt in $(seq 30); do
    pg_isready -h 127.0.0.1 -U pennyos -d pennyos && exit 0
    sleep 1
  done
  exit 1
'

kubectl exec postgres -- psql -v ON_ERROR_STOP=1 -U pennyos -d pennyos \
  -c "CREATE ROLE pennyos_runtime LOGIN PASSWORD 'pennyos_runtime_kind';"

kubectl apply -f - <<YAML
apiVersion: batch/v1
kind: Job
metadata:
  name: pennyos-migrate
spec:
  backoffLimit: 0
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: migrate
          image: $api_image
          imagePullPolicy: IfNotPresent
          args: ["migrate", "up"]
          env:
            - name: PENNYOS_DATABASE_URL
              valueFrom:
                secretKeyRef:
                  name: pennyos-migrator
                  key: PENNYOS_DATABASE_URL
YAML
if ! kubectl wait job/pennyos-migrate --for=condition=Complete --timeout=90s; then
  kubectl logs job/pennyos-migrate
  exit 1
fi

helm install api "$api_checkout/chart/" \
  --set "image.tag=$cluster,database.existingSecret.name=pennyos-postgres,auth.existingSecret.name=pennyos-postgres" \
  --wait --timeout=2m

cat > "$work_dir/ui-values.yaml" <<YAML
image:
  tag: $cluster
env:
  - name: NUXT_API_BASE_URL
    valueFrom:
      secretKeyRef:
        name: pennyos-ui-config
        key: api-url
httpRoute:
  enabled: true
  parentRefs:
    - name: pennyos-smoke
      sectionName: http
  hostnames:
    - localhost
YAML

helm install ui chart/ --values "$work_dir/ui-values.yaml" --wait --timeout=2m
kubectl wait gateway/pennyos-smoke --for=condition=Programmed --timeout=2m
kubectl wait httproute/ui-pennyos-ui \
  --for='jsonpath={.status.parents[0].conditions[?(@.type=="Accepted")].status}=True' --timeout=2m
kubectl wait httproute/ui-pennyos-ui \
  --for='jsonpath={.status.parents[0].conditions[?(@.type=="ResolvedRefs")].status}=True' --timeout=2m

gateway_selector="gateway.envoyproxy.io/owning-gateway-namespace=$namespace,gateway.envoyproxy.io/owning-gateway-name=pennyos-smoke"
gateway_service=$(kubectl -n envoy-gateway-system get service -l "$gateway_selector" -o jsonpath='{.items[0].metadata.name}')
kubectl -n envoy-gateway-system port-forward --address=127.0.0.1 "service/$gateway_service" :80 > "$work_dir/gateway.log" 2>&1 &
forward_pid=$!
gateway_port=
for ((attempt = 0; attempt < 40; attempt++)); do
  gateway_port=$(sed -nE 's/^Forwarding from 127\.0\.0\.1:([0-9]+) -> [0-9]+$/\1/p' "$work_dir/gateway.log")
  if [[ -n "$gateway_port" ]]; then break; fi
  if ! kill -0 "$forward_pid" 2>/dev/null; then break; fi
  sleep 0.25
done
if [[ -z "$gateway_port" ]]; then
  cat "$work_dir/gateway.log" >&2
  exit 1
fi
gateway_url="http://127.0.0.1:$gateway_port"

# Only localhost supports HTTP enrollment. The randomly assigned port is
# part of the browser origin and must match exactly for authenticated writes.
helm upgrade api "$api_checkout/chart/" --reuse-values \
  --set-string "auth.origin=http://localhost:$gateway_port" --wait --timeout=2m
expect_api_status ready
kubectl exec deployment/pennyos-api -- /pennyos-api accounts create smoke@example.test |
  node chart/tests/gateway-browser.mjs "$gateway_port" "$api_origin"
test "$(through_gateway /healthz)" = OK
kubectl exec deployment/ui-pennyos-ui -- node -e 'if (process.getuid() === 0) process.exit(1)'

kubectl scale deployment/pennyos-api --replicas=0
kubectl rollout status deployment/pennyos-api --timeout=2m
expect_api_status unavailable
test "$(through_gateway /healthz)" = OK
kubectl wait pod -l app.kubernetes.io/instance=ui --for=condition=Ready --timeout=30s

kubectl scale deployment/pennyos-api --replicas=1
kubectl rollout status deployment/pennyos-api --timeout=2m
expect_api_status ready

helm upgrade ui chart/ --values "$work_dir/ui-values.yaml" --set replicaCount=2 --wait --timeout=2m
kubectl wait deployment/ui-pennyos-ui --for='jsonpath={.status.readyReplicas}=2' --timeout=2m
expect_api_status ready

helm rollback ui 1 --wait --timeout=2m
kubectl wait deployment/ui-pennyos-ui --for='jsonpath={.status.readyReplicas}=1' --timeout=2m
expect_api_status ready

helm uninstall ui --cascade foreground --wait --timeout=2m
kubectl wait --for=delete deployment/ui-pennyos-ui service/ui-pennyos-ui httproute/ui-pennyos-ui --timeout=90s
kubectl wait deployment/pennyos-api --for=condition=Available --timeout=30s
kubectl get secret/pennyos-ui-config -o name
printf 'UI uninstalled. API and the UI configuration Secret are still present.\n'
