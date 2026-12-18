# Library frontend

Library is a Czech-language book catalog. The first development phase sets up Vue 3, TypeScript, Vite, Vue Router, Pinia, Czech translations and runtime configuration. The catalog uses PrimeVue, Sass and Axios.

**Expected result** — The browser tab and dashboard heading both read **Knihovna**. Select **Otevřít katalog** to open the catalog and **Domů** to return. The dashboard requests `GET /api/statistics` on each visit. An empty catalog shows **0**. If the request fails, select **Zkusit znovu** to retry or open the catalog directly. Vue Router loads each view on demand. The catalog at `/books` stays visible behind the drawer at `/books/:id`. Invalid or missing books display **Kniha nebyla nalezena** in the drawer. An unmatched URL displays **Stránka nenalezena** as a separate page. Search by title, author or publication year. After 300 ms of inactivity, the catalog returns to page one and updates the URL without adding a history entry. Sorting and page size are preserved. Select a book title to see its author, publication year, rating and annotation. Select **Vytisknout seznam** to print all matching books in the current sort order, across all pages. The button loads the complete list before opening the browser print dialog. Select **Přihlásit se** to open the login dialog without leaving the current page. After identity verification, the header shows the username. Logout and JSON import are planned. See the [implementation plan](docs/DEVELOPMENT_STATUS.md) in Czech.

## Quick start

You can run the frontend on its own. Opening a valid UUID v7 requests the book details from the backend. To test the missing-book drawer without the API, open [an invalid book ID](http://localhost:10000/books/invalid).

1. Install Node.js and npm. The [package manifest](package.json) requires Node.js `^22.18.0 || >=24.12.0`. The client was tested with Node.js 22.23.1 and npm 12.1.0.
2. Open a terminal in the `24u-library-client` repository root. The first install needs access to the npm registry.
3. Run the following commands. `npm ci` replaces the local dependency directory using [package-lock.json](package-lock.json). Repeat it after the lockfile changes.

```sh
node --version
npm --version
npm ci
npm run dev
```

Open [the local client](http://localhost:10000/) and check the tab title. Keep the terminal open while editing. Stop Vite with Ctrl+C. For later starts, run `npm run dev` alone.

### Verify the server

In a second terminal, check that the server returns the HTML entry point and the runtime configuration.

```sh
curl -fsS http://localhost:10000/
curl -fsS http://localhost:10000/config.js
```

The first response includes the app container and a reference to `/config.js`. The second contains the JavaScript configuration shown below. Both requests returned HTTP 200 during verification.

### Run in WebStorm

1. Open the client repository root and select the project Node.js interpreter and npm.
2. Run `npm ci` in the IDE terminal if dependencies are missing.
3. Select **Library frontend** and click **Run**. The [shared run configuration](.run/Library%20frontend.run.xml) invokes the same `dev` script as the terminal. If the configuration is unavailable, run `dev` from [package.json](package.json).

Vite uses port **10000** in both cases. With `--strictPort`, a second instance exits if the port is occupied. Stop the first instance before switching between the terminal and WebStorm. The port applies only to the development server.

## Optional backend setup

Keep `24u-library-client` and `24u-library-server` side by side. Start Docker with Compose v2. In a separate terminal, open the **server** repository root, follow its README and choose one mode.

| Goal | Command in the server repository | Services |
|---|---|---|
| Run the API without local PHP | `sh setup.sh` | Apache, PHP and MariaDB in Docker |
| Develop PHP in PhpStorm | `sh setup.sh --ide` | Local PHP server and MariaDB in Docker |

Follow the setup prompts for the initial administrator password. Keep credentials out of the frontend, including `VITE_` variables. With the default backend port, check the API and database separately.

```sh
curl -fsS http://localhost:8080/api/health
curl -fsS http://localhost:8080/api/statistics
```

Expect `{"status":"ok"}` and a JSON object with a numeric `totalBooks` field. A 404 at the API root is expected. Run Vite separately from the client directory. For the combined deployment, the client has its own Nginx image (see [Docker image](#docker-image)).

The backend development configuration allows credentialed requests from `http://localhost:10000` by default. Use `localhost` consistently for both services. Chrome blocks cross-origin reads from `http://localhost:5173` with these defaults, even if an OPTIONS request returns 204. To use a different frontend port, add the exact origin to both `cors.allowedOrigins` and `auth.csrf.trustedOrigins` in the server's `config/appsettings.development.yaml`. Restart the backend and rebuild its image if it contains a copy of that file.

## Runtime configuration

The browser loads `/config.js` before the application bundle. The default `public/config.js` targets the local backend.

```js
window.config = {
  apiOrigin: 'http://localhost:8080',
}
```

Set `apiOrigin` to an HTTP or HTTPS origin such as `https://api.test.com`. Include only the scheme, host and optional port. Omit the trailing slash, path, credentials, query and fragment. Each API service will supply its complete path, for example `/api/books`.

For local development, edit `public/config.js`. For a built client, replace `config.js` in the deployed web root and reload the page. A new build copies the source file again. For the combined Nginx deployment, set the origin to the public site origin, for example `http://localhost:8080`. Keep this script writable only by trusted administrators and never include secrets.

If the file is missing or the value is invalid, the app displays a Czech configuration error before mounting. Check that `/config.js` serves JavaScript and that the origin matches the format above. Valibot checks the format only. If the API is unreachable, the drawer offers a retry.

## Project structure and naming

The client groups files by responsibility. The table shows where to add each file as features are implemented. Git tracks a directory once it contains files.

| Location | Responsibility | Example |
|---|---|---|
| `src/router/` | Router setup, route names and paths | `index.ts`, `route.enum.ts`, `route.registry.ts` |
| `src/views/` | Route-level pages | `BooksView.vue` |
| `src/layouts/` | Shared page layout | `AppLayout.vue` |
| `src/components/` | UI elements and forms | `BookDetailDrawer.vue` |
| `src/stores/` | Pinia setup stores for view data, authentication and layout | `books.store.ts` |
| `src/api/` | Shared HTTP client | `api.ts` |
| `src/api/services/` | One method per endpoint | `books.service.ts` |
| `src/model/dto` | Valibot schemas and inferred API types | `book-write.request.ts` |
| `src/model/localData` | Editable form state and validation | `login-form.data.ts` |
| `src/helpers/` | Shared utilities | `local-storage.helper.ts` |
| `src/i18n/` | Czech UI messages | `cs.json` |
| `src/assets/styles` | SCSS variables and mixins | `_colors.scss` |
| `src/__tests__/` | Unit and component tests | `app-root.spec.ts` |

Use PascalCase for Vue filenames and types, and `kebab-case.type.ts` for TypeScript files. Entry points (`main.ts`, `router/index.ts`), `externalconfig.ts` and `api/api.ts` keep their designated names. Use camelCase for methods and append `Async` to asynchronous methods. Use `@/` to import across directories under `src`.

Dashboard and Books each use a Pinia setup store. The dashboard tracks the total book count, while the catalog tracks the number of matching results. The book detail drawer shares the catalog store. Keep draft data local to the form and pass only validated output to API services.

## Typography and spacing

The client serves Inter Variable from the same origin. Vite bundles the Latin and extended Latin WOFF2 subsets for Czech text. The [Inter license](public/licenses/inter.txt) ships with the build. The fallback stack is `system-ui, sans-serif`.

Use the `--library-*` properties in `src/assets/styles` and `src/assets/styles`. Each spacing step is 0.25rem. For example, `var(--library-space-4)` is 1rem. Available steps are 1, 2, 3, 4, 5, 6, 8, 10 and 12.

## Responsive layout

Define widths once in [the SCSS breakpoint map](src/assets/styles/abstracts/_breakpoints.scss). Write base styles for small screens and use inclusive minimum widths for larger screens.

```scss
@use '@/assets/styles/abstracts/breakpoints' as bp;

.toolbar {
  display: grid;

  @include bp.breakpoint-up(md) {
    display: flex;
  }
}
```

`breakpoint-up(md)` starts at 768px. For a rule that applies strictly below that width, use `breakpoint-down(md)`. The global stylesheet generates `--breakpoint-xs` through `--breakpoint-xxl` on `:root` for JavaScript consumers. Use the mixins in media queries.

## Checks and production build

Run these commands from the client repository root.

| Command | Purpose |
|---|---|
| `npm run type-check` | Check application, tooling and test types |
| `npm run test:unit -- --run` | Run Vitest once in jsdom |
| `npm run test:unit` | Run Vitest interactively during development |
| `npx --no-install eslint .` | Check ESLint rules without applying fixes |
| `npx --no-install oxlint .` | Check Oxlint rules without applying fixes |
| `npm run build-only` | Generate static files in `dist/` with Vite |
| `npm run build` | Run the type check and production build in parallel |
| `npm run preview` | Serve the last build locally at the URL printed by Vite |
| `npm audit --omit=dev` | Check production dependencies |
| `npm audit` | Include development dependencies |

**Commands that edit files:** `npm run lint` applies Oxlint and ESLint fixes. `npm run format` rewrites files under `src/` with Prettier. Review the diff before committing.

The build copies `public/config.js` to `dist/config.js`. The production web server determines the public port. The development port is independent of the build output.

### Verification and limitations

On 17 December 2026, a clean installation from the lockfile passed type checking, the production build, both linters and all 20 tests. The production audit reported zero findings. The full audit reported five moderate findings in the `@vue/test-utils` dependency tree. No forced downgrade was applied.

The terminal startup and HTTP checks were verified locally. On 17 December 2026 the full build and all 38 tests passed. Chrome checks against Vite preview confirmed that each view loads on demand. To repeat the routing checks, run `npm run build` and `npm run preview`, then use the preview URL printed by Vite.

1. From the dashboard, open the catalog. Use Back and Forward to switch between the two pages.
2. Open `/books/invalid?search=Test&page=3&pageSize=20&sortBy=title&sortDirection=desc` directly and reload. The missing-book drawer should remain open.
3. Press Escape and reload. The catalog URL should retain all five query parameters.
4. Open `/books/invalid/extra` and reload. The full-page error should link back to the catalog.

Vite preview serves the local build. The WebStorm GUI, browser-to-API integration and combined Docker deployment remain unverified.

## Docker image

Per server decision D-42, the client runs as the `frontend` service of the server's Compose stack. The [Dockerfile](Dockerfile) installs dependencies with `npm ci`, runs `npm run build` and copies `dist/` into an Nginx image without Node. [docker/nginx.conf](docker/nginx.conf) defines the runtime behaviour:

- `/api` and `/api/…` go unchanged to `backend:80`, including cookies, auth headers, multipart uploads up to 6 MB and error responses.
- Client routes such as `/books/{id}` fall back to `index.html`. Missing files with an extension return 404, not the app.
- `/assets/` is cached for a year as immutable. `index.html` uses `no-cache` and `/config.js` uses `no-store`, so a replaced config applies after F5 without a rebuild. To replace it, mount a file over `/usr/share/nginx/html/config.js`.
- The CSP allows same-origin scripts only. Styles need `'unsafe-inline'` because PrimeVue injects its theme as `<style>` elements.

Third-party license notices from the bundle are written to `dist/licenses/third-party.md`, next to the Inter font license.

```sh
docker build -t library-client .
```

## Troubleshooting

| Symptom | Check |
|---|---|
| Blank page | Check the title and the two frontend HTTP responses above. The dashboard should display a heading. Check that the view files under /assets/ load successfully in the production build. |
| Czech configuration error | Check [public/config.js](public/config.js), remove any trailing slash or path from `apiOrigin` and reload. |
| Vite reports an occupied port | Stop the existing process on port 10000 before launching another instance. |
| API works in curl but fails in a browser | Check the exact frontend origin in both development allowlists and confirm that the backend loaded the changes. |

## Authentication at startup

The public catalog opens while Pinia checks the session. A valid stored access token triggers only `GET /api/auth/me`. If the token is missing, expired or rejected with `401 UNAUTHORIZED`, the client attempts one cookie-based `POST /api/auth/refresh` and verifies any new token with `/me`. A 401 on refresh is expected for anonymous visitors. A network failure leaves authentication unavailable and preserves any unexpired token awaiting verification.

Where Web Locks are available, tabs coordinate startup before reading storage. Without Web Locks, startup is coordinated only within each tab. Login, refresh and logout enable cross-origin credentials and send `X-CSRF-Protection: 1` to the configured API origin.

The demo design stores the access token and expiry in localStorage. Same-origin scripts can read this data, so XSS can expose the token. The refresh token stays in an HttpOnly cookie. Reassess access token storage before production use.
