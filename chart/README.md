# Deploy PennyOS UI with Helm

The chart runs the production Nitro server as a non-root user, behind a ClusterIP Service on port 3000. Both Kubernetes probes default to the UI’s `/healthz` endpoint. The UI stays available during an API outage so the sign-in screen can report the connection failure.

See the [paired installation and recovery guide](https://github.com/Penny-Labs/pennyos-api/blob/main/docs/deploy-and-test.md) for database setup, exact Helm settings and operator enrollment. After installation, verify the [first workspace](../docs/first-workspace.md) from the intended browser origin.

## Build and configure

Use Docker, Kubernetes, kubectl, and Helm. For a local cluster, load the image into its nodes or use a registry the cluster can pull from.

```sh
docker build --tag pennyos-ui:local .
helm package chart/
```

Set `image.repository` and `image.tag` to select an image. Set `image.digest` to pin the registry image by digest. A digest takes precedence over the tag. Use `imagePullSecrets` for a private registry. Set replica count, resource requests and limits, Service port, and probe timing in values.

Set `NUXT_API_BASE_URL` to the PennyOS API’s HTTP(S) origin from the UI pod. The browser calls `/api/v1/` on the UI origin. Set the API chart’s `auth.origin` to the exact HTTPS origin users open, including any nonstandard port. Leave the API HTTPRoute disabled for this arrangement. The status page calls `/api/status` on that same UI origin. The Nuxt server checks the configured API’s `/readyz` and returns a status such as `ready` or `not-ready`. The server reads the API origin at runtime and keeps it out of public configuration.

```yaml
env:
  - name: NUXT_API_BASE_URL
    value: http://pennyos-api.pennyos-review.svc:8080
```

To read the origin from an existing Secret in the release namespace, use the `valueFrom.secretKeyRef` form in [the example values](examples/httproute-values.yaml). Supply credential-bearing values through existing Secret references. `NUXT_PUBLIC_FIXTURES_ENABLED` is a browser-visible boolean that defaults to false.

## Install, upgrade, roll back, and uninstall

Save the settings for your cluster in `ui-values.yaml`.

```sh
helm install ui chart/ --namespace pennyos-review --create-namespace --values ui-values.yaml --wait
kubectl --namespace pennyos-review port-forward service/ui-pennyos-ui 3000:3000
```

For a local test with the API chart's default `auth.origin`, open [PennyOS](http://localhost:3000). The hostname and port must match the API setting for sign-in and passkeys. Stop the port-forward before continuing.

```sh
helm upgrade ui chart/ --namespace pennyos-review --values ui-values.yaml --wait
helm history ui --namespace pennyos-review
helm rollback ui 1 --namespace pennyos-review --wait
helm uninstall ui --namespace pennyos-review --wait
```

Use the known-good revision from `helm history`. The API release, PostgreSQL, and existing Secrets have separate lifecycles.

## Install a published chart from GHCR

UI CI publishes the production image on successful pushes to `main`. Find its commit SHA and multi-platform index digest in the run summary. With that SHA in `ui_commit`, you can pull the image directly with Docker.

```sh
docker pull "ghcr.io/penny-labs/pennyos-app:sha-$ui_commit"
```

For the Phase 6 checkpoint, deploy the **checkout chart** using the verified image digest. A main push publishes an image only. The older OCI release example below pins its own earlier image by digest. Set the API origin and any other deployment-specific overrides in `ui-values.yaml`.

```sh
helm install ui oci://ghcr.io/penny-labs/charts/pennyos-ui \
  --version 0.1.0 --namespace pennyos-review --create-namespace --values ui-values.yaml --wait
helm upgrade ui oci://ghcr.io/penny-labs/charts/pennyos-ui \
  --version 0.1.0 --namespace pennyos-review --values ui-values.yaml --wait
```

Select the intended chart version when upgrading. To use a different image, set `image.repository` and `image.digest` in your values. To select an image by tag instead, set `image.repository` and `image.tag` and clear `image.digest` with an empty string.

## Release a chart version

Set `version` in `chart/Chart.yaml` and land the change on `main`. Wait for UI CI to publish and verify the image for the commit you want to release. Set `release_commit` to that commit's SHA and push a matching Git tag, such as `chart-v0.1.0` for chart version `0.1.0`.

```sh
git tag chart-v0.1.0 "$release_commit"
git push origin refs/tags/chart-v0.1.0
```

GitHub creates each new GHCR package as private. After the first successful publish, set the UI image and chart packages to Public in their GitHub Package settings and verify both pull without credentials.

The **Publish UI chart** workflow records the chart version, chart digest, and pinned image digest in its run summary. If you tagged the commit before UI CI finished, rerun the chart workflow once UI CI passes. Use a new chart version for changes to an existing release.

## Route through a Gateway

HTTPRoute is disabled by default. To expose the UI through an existing Gateway, install the Gateway API CRDs and a compatible controller. Set `httpRoute.enabled`, `httpRoute.parentRefs`, and the intended `httpRoute.hostnames`. The Gateway handles TLS. For a Gateway in a different namespace, configure its listener’s `allowedRoutes` to admit the UI namespace. The example values use placeholder image and Secret names.

## Verify the chart locally

```sh
bash chart/tests/render.sh
```

This lints, renders, and packages the chart with Helm. It checks the default and example values, including an HTTPRoute opt-out render.

For the paired test, install Node.js 26, Yarn 4.12.0, Chromium for Playwright, Docker, curl, Bash, kind 0.33.0, kubectl 1.36.4, and Helm 4.3.2. Place a clean PennyOS API checkout at `../pennyos-api` or set `PENNYOS_API_CHECKOUT` to its path.

```sh
yarn install --immutable
yarn exec playwright install chromium
bash chart/tests/kind-smoke.sh
```

The test builds both working trees and prints the API revision. It provisions disposable PostgreSQL, runs the API migration Job and configures the exact loopback browser origin for Envoy Gateway. Chromium checks API readiness, enrolls with a disposable operator token, signs in with MFA, creates a sample account, imports the example CSV and verifies the dated overview after a reload. The test also checks that the private API origin stays server-side. It then takes the API down and restores it, upgrades and rolls back the UI, and uninstalls the UI release. The test uses a temporary kubeconfig and deletes its cluster on exit.

### Phase 0 results

On December 5, 2026, `bash chart/tests/render.sh` passed with Helm 4.3.2. The paired `bash chart/tests/kind-smoke.sh` run used API revision `64ef175dba126ebd9fd0fe7d7cd154a1d691a18e` in a disposable kind cluster.

- Both images built, the PostgreSQL migration Job completed, and Helm installed both releases.
- Chromium opened Personal through the UI HTTPRoute and saw the API ready. Its requests and the rendered page kept the private Service origin server-side.
- Scaling the API to zero changed the UI status to unavailable while `/healthz` stayed healthy. Bringing the API back restored the ready status.
- Helm upgraded the UI to two ready replicas, rolled back to one, and uninstalled the UI. The API remained available and the configuration Secret remained in place until cluster cleanup.
