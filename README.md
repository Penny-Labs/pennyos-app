# PennyOS UI

PennyOS opens your first private workspace after sign-in. The Nuxt server connects to a private PennyOS API. The browser uses the UI’s own origin and a server-issued HTTP-only session cookie.

## Try the whole app

Place this checkout next to [pennyos-api](https://github.com/Penny-Labs/pennyos-api). With Docker Compose, Make, Bash and OpenSSL installed, run these commands from the API checkout.

```sh
make app-up
make app-status
./scripts/local-app.sh accounts create tester@example.test
```

Open [PennyOS](http://localhost:3000) and follow [Your first workspace](docs/first-workspace.md) to sign in, import four sample transactions, and check the resulting balance, spending and transfer. The stack keeps its database and key across restarts. See [setup and recovery](https://github.com/Penny-Labs/pennyos-api/blob/main/docs/deploy-and-test.md) for Kubernetes and backup instructions.

For a no-login tour, open [Demo mode](http://localhost:3000/demo). Switch between daily activity and running totals on Overview. In [demo Insights](http://localhost:3000/demo?page=insights), follow purchases from categories to merchants. See [Read the charts](docs/first-workspace.md#read-the-charts) for the amounts behind the graphs. The fictional changes stay in the current tab until you reload or leave. Sign in and select **Sample records** to test actual imports, editing and persistence separately from **My records**. When finished, run `make app-down` in the API checkout. That removes the containers and keeps the database and `.pennyos-local/app.env` for the next start.

Use [What you can test locally](docs/local-finance.md) to find familiar Rocket Money and earlier PennyOS workflows, check the results and see which actions still require an outside service.

If you have existing local data, run `make app-backup` in the API checkout while the database is running. Keep the dump private and protect a separate copy of `.pennyos-local/app.env`. For a stopped app, see [local backup and recovery](https://github.com/Penny-Labs/pennyos-api/blob/main/docs/deploy-and-test.md#back-up-the-local-compose-app).

Upgrade to the matching API and schema 17 before starting this UI. The sign-in form requests a browser-session cookie by default. Select **Keep me signed in for up to 12 hours** on a private device to keep it after closing the browser. Always sign out on shared devices because some browsers restore their previous session. The update keeps transaction notes and edits through reimports, and excludes pending and ignored entries from cash flow. See [categorizing transactions](docs/first-workspace.md#categorize-a-transaction) for the difference between a preview, a correction and an automatic rule.

The UI loads [amCharts 5 for Vue](https://docs.amcharts.com/v5/getting-started/integrations/vue/) for cash flow, spending projections, Sankey diagrams and balance history. It uses [TradingView Lightweight Charts](https://tradingview.github.io/lightweight-charts/tutorials/vuejs/wrapper) for recorded holding prices. Both libraries render locally when a chart has enough observations. No financial data goes to a chart provider. Keep the built-in branding and [chart credits](public/licenses/index.html) available when packaging the UI.

## PennyOS artwork

[PennyOS marks](public/brand) include the static vector from the archived logo component, the transparent white and green PNG for dark screens, the black and green print variant and both original robot icons. [The web manifest](public/site.webmanifest) and the page head use the archived home screen and browser icons. The [animated SVG](app/assets/brand/PennyLogoAnimated.svg) is kept as source. It contains its own animation player, so the app does not serve or execute it.

## Run locally

Use Node.js 26 and Yarn 4.12.0. If Yarn is missing, install it with `npm install --global @yarnpkg/cli-dist@4.12.0`.

```sh
yarn install --immutable
cp .env.example .env
yarn dev
```

Open [PennyOS](http://localhost:3000). To connect to the local API, run `make start` in a sibling `pennyos-api` checkout with Docker and Compose available. The example sets `NUXT_API_BASE_URL=http://127.0.0.1:8080` for that setup. See the [API setup guide](https://github.com/Penny-Labs/pennyos-api#run-locally) for PostgreSQL and migration prerequisites.

Create an account with the operator command in the [API sign-in guide](https://github.com/Penny-Labs/pennyos-api#local-sign-in). Choose **Set up account** and enter the token privately, name your workspace, choose a password, scan the QR code and save the recovery codes. Wait for the next authenticator code before signing in. Settings lets you add a passkey, change credentials or revoke sessions. To replace a lost authenticator, use **Recover account** with your password and one recovery code, or request an operator reset token.

Use `http://localhost:3000` for the browser in local development. For other environments set the API's `PENNYOS_AUTH_ORIGIN` to the exact HTTPS UI origin. Keep `NUXT_API_BASE_URL` server-side. The connection check at `/status` is available even when sign-in cannot reach the API.

Set `NUXT_PUBLIC_FIXTURES_ENABLED=true` in `.env` and restart the dev server to open **Component preview** at `/preview`. Its sample transactions and notes live in the preview page and reset when you leave it.

Open **Personal workspace preview** from that page to try the Personal layout, simulated sign-in and sign-out, and recovery states without an API connection.

See the [Personal overview design reference](docs/design/personal-style-reference.md) for the Phase 1 style and the desktop and mobile financial overview mockups.

## Enter financial data

Use **Add account** for accounts, assets and debts. Set the currency when creating the account. Leave an unknown opening value blank. Open an account to record later balances, position statements and manual activity. Select **Sources** to match another statement and decide which fields to use. Unconfirmed matches supply no values.

For a trial run select **Sample records**, create a USD bank account and open **Imports**. Choose **Download a sample bank export** to practice [mapping columns](docs/first-workspace.md#map-a-bank-export). You can use the bank's original column names or a file without a header. Choose the [whole statement](docs/first-workspace.md#review-a-large-statement), even when it contains years of activity. Review the destination, dates, amount signs and classifications before applying. Keep fictional records in Sample records. The [CSV guide](https://github.com/Penny-Labs/pennyos-api/blob/main/docs/imports.md) explains formats, examples and matching across exports.

An invalid file changes no activity. After an interrupted apply, use **Check saved status** or reopen the job from Recent imports. Review a stale file again. Open the account’s activity and select a description to inspect original values and correct the classification. Corrections survive reimports until you restore the source.

Choose **Dates and accounts** on Overview, Activity, Portfolio or Net worth to inspect a period. Use **Settings** to enable Household or Business independently. The [walkthrough](docs/first-workspace.md) explains the supported views and [verification results](https://github.com/Penny-Labs/pennyos-api/blob/main/docs/verification.md) cover the paired builds.

### Bank directory and icons

[Search for a bank or enter one manually](docs/first-workspace.md#distinguish-accounts-at-different-banks). The UI loads the [U.S. name list](app/assets/banks/us.txt) on demand. Saved names stay within the workspace. A recognized name or [alias](app/utils/institutions.ts) selects a public directory ID. The browser requests the icon from the PennyOS API through the same origin. The API checks workspace access and requests the public website icon over HTTPS. The bank sees the server’s address. The browser does not send it any cookies, search text or financial data.

Keep bank images out of the repository, database and application caches. The image response uses `Cache-Control: no-store`. Missing, ambiguous and unreachable sites show initials. See the [directory attribution](public/licenses/index.html) and [API site directory](https://github.com/Penny-Labs/pennyos-api/tree/main/internal/institution) before updating bank names.

To refresh the directory, download `financial_institutions.json` from the revision linked in the credits, then run this command from the UI repository root. To use a newer revision, update the source link and check its license and the name changes before committing.

```sh
jq -r '.[].display_name' financial_institutions.json | LC_ALL=C sort -u | LC_ALL=C grep -vxE '(Bank|not applicable)' > app/assets/banks/us.txt
```

## Check the UI

```sh
yarn lint
yarn test:unit
yarn check
yarn exec playwright install chromium
yarn test:e2e
```

`yarn check` runs TypeScript validation and builds the production server. The browser suite starts that build and a local API fixture on loopback ports 43127–43129. It checks the `/readyz` contract, preview behavior, keyboard interactions, and private configuration. On a fresh Linux runner, use `yarn exec playwright install --with-deps chromium` to install Chromium system libraries as well.

Yarn may report the starter’s existing `rolldown` peer warning during install. This warning was present before the UI foundation changes. Immutable install, type checking, and build pass.

GitHub Actions runs ESLint and TypeScript validation in the **Lint** job. The **Test** job checks chart calculations and rule decisions with Node’s test runner, then builds the app and runs the Chromium suite.

### Exercise the real API locally

With Docker, OpenSSL, Make, Go and the sibling `../pennyos-api` checkout available, run `yarn test:paired`. This builds both projects and runs the selected scenarios in groups of up to 12. Each group uses a fresh PostgreSQL 18 container on a random loopback port and creates its own test credentials. This keeps the normal sign-in limits in place when many users enroll through the same loopback address. The script stops each container and leaves development databases alone. For a focused run, try `yarn test:paired --grep 'review an applied statement'`.

The suite checks local authentication and recovery, account and source management, CSV mapping, overlapping imports, optional views, activity reconciliation, net worth, portfolio history and mobile layouts. It also runs sign-in and both chart libraries with off-site browser requests blocked. A separate test restores a backup to a second database, clears restored sessions and login challenges, signs in again with the original authenticator, and checks ownership, financial records and access to an encrypted fixture connection. Allow an authenticator interval for this test. Leave loopback ports 43130–43132 free.

To run against a database you manage, use a disposable, migrated database. Create its restricted runtime login as described in the API guide. Set `PENNYOS_TEST_RUNTIME_DATABASE_URL` to that login's connection URL and `PENNYOS_SECRET_KEY` to the temporary test key. The test creates accounts and leaves their records in this database. Build the current sibling API with `make -C ../pennyos-api build`, then run `yarn build` and `yarn test:live`. The suite starts the API and production UI on loopback ports 43130 and 43131. It exercises the one-time CLI handoff, authenticator setup, a Chromium virtual passkey, workspace switching, settings and recovery. This suite is separate from fixture previews.

## Run the production image

```sh
docker build --tag pennyos-ui:local .
docker run --rm -p 127.0.0.1:3000:3000 pennyos-ui:local
```

Pass `-e NUXT_API_BASE_URL=http://host.docker.internal:8080` to connect to a reachable host API on Docker Desktop. The API must listen on an address the container can reach. In Kubernetes, use the API’s internal Service URL. See the [Helm deployment guide](chart/README.md) for runtime settings and paired verification.
