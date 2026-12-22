# Library web client

The Library web client is a Czech-language book catalog built with Vue 3, TypeScript, Vite, PrimeVue and Sass. Visitors search, sort, open and print books; signed-in administrators add, edit, delete, import and export them. The REST API lives in a separate repository, [24u-library-server](https://github.com/sovistem/24u-library-server). The implementation plan is in [docs/DEVELOPMENT_STATUS.md](docs/DEVELOPMENT_STATUS.md) (Czech).

## Quick start – pick one mode

Every mode starts with **one command**. Keep both repositories side by side:

```text
your-folder/
├── 24u-library-server/   ← API, Docker Compose, setup.sh
└── 24u-library-client/   ← this repository
```

| # | Goal | Command | Needs | Open |
|---|---|---|---|---|
| 1 | Develop the UI with hot reload | `npm ci && npm run dev` (here) | Node.js `^22.18.0 \|\| >=24.12.0` and a running API (mode 1 or 3 of the server) | http://localhost:10000 |
| 2 | Run the whole application | `sh setup.sh` (in the **server** repository) | Docker with Compose v2 | http://localhost:8080 |
| 3 | Try the production build | `npm run build && npm run preview` (here) | Node.js and a running API | the URL printed by Vite |
| 4 | Build only the client image | `docker build -t library-client .` (here) | Docker | see [4. Client image alone](#4-client-image-alone) |

Sign in as `admin` with the password you chose during the server's first `setup.sh` run.

### Check the installation

With mode 1 running, check the page and its runtime configuration in a second terminal:

```sh
curl -fsS http://localhost:10000/
curl -fsS http://localhost:10000/config.js
curl -fsS http://localhost:8080/api/statistics
```

Expect the HTML entry point with a reference to `/config.js`, the `window.config` script shown in [Runtime configuration](#runtime-configuration) and a JSON object such as `{"totalBooks":3}`. In the browser, the tab and the dashboard heading read **Knihovna** and the red card shows the number of books.

### Configuration in one sentence

The browser loads `/config.js` before the app, and its `apiOrigin` tells the client where the API is. The default `http://localhost:8080` fits modes 1 and 3; in mode 2 the server generates the file for you. Details are in [Runtime configuration](#runtime-configuration).

## 1. Local development

```sh
npm ci        # first time and after package-lock.json changes
npm run dev   # every time
```

Vite serves the app on http://localhost:10000 with hot reload. Stop it with Ctrl+C. `npm ci` installs exactly what [package-lock.json](package-lock.json) lists (like `dotnet restore` with a lock file); the first run needs access to the npm registry. The client was tested with Node.js 22.23.1.

**Start the API first.** In the server repository run `sh setup.sh --dev` (local PHP with debugging) or `sh setup.sh --backend` (API in Docker). Both listen on http://localhost:8080 and already trust `http://localhost:10000` for browser login (CORS and the CSRF origin check). Without the API the pages still open, but data areas show an error with **Zkusit znovu**. To see the missing-book drawer without the API, open [an invalid book ID](http://localhost:10000/books/invalid).

- **Port 10000 is fixed** (`--strictPort`): a second Vite instance exits instead of picking another port, because the API trusts only this origin. Use `localhost`, not `127.0.0.1`, in the browser.
- **Different frontend port:** add the exact origin to both `cors.allowedOrigins` and `auth.csrf.trustedOrigins` in the server's `config/appsettings.development.yaml` and restart the API.

### WebStorm

1. Open this repository and select the project Node.js interpreter and npm.
2. Run `npm ci` in the IDE terminal if `node_modules` is missing.
3. Select the shared run configuration **Library frontend** ([.run/](.run/Library%20frontend.run.xml)) and click **Run**. It starts the same `dev` script. Stop a terminal instance first, as both use port 10000.

Start order with PhpStorm: run **Library API (localhost 8080)** in the server project first, then **Library frontend** here.

## 2. Whole application in Docker Compose

> **Run it from the server repository.** Compose lives there and builds this client from `../24u-library-client` (or `CLIENT_DIR`). The server README describes every step, the settings and daily commands.

```sh
cd ../24u-library-server
sh setup.sh
```

Then open http://localhost:8080. What this repository contributes:

```text
Your browser ──► frontend (Nginx, this repository)  ──► backend (Apache + PHP) ──► mariadb
                 /            → Vue files
                 /books/123   → index.html (Vue Router)
                 /api/...     → passed on unchanged
```

- **[Dockerfile](Dockerfile)** – multi-stage build: `npm ci` and `npm run build` in Node, then only `dist/` in a small Nginx image (like an SDK image to publish and a runtime image to run in .NET).
- **[docker/nginx.conf](docker/nginx.conf)** – serves the app, falls back to `index.html` for client routes and forwards `/api` to `backend:80`. Details in [Nginx image](#nginx-image).
- **`config.js`** – Compose writes it at container start from the server's `PUBLIC_ORIGIN`, so the page and the API share one origin and no rebuild is needed when the address changes.

After code changes in this repository, run `sh setup.sh` again; it rebuilds the image.

## 3. Production build and preview

```sh
npm run build     # type check and Vite build into dist/
npm run preview   # serve dist/ locally
```

`dist/` contains hashed bundles, `config.js` copied from `public/`, the Inter font license and `licenses/third-party.md` with the notices of all bundled packages. To repeat the routing checks against the preview:

1. From the dashboard, open the catalog. Use Back and Forward to switch between the two pages.
2. Open `/books/invalid?search=Test&page=3&pageSize=20&sortBy=title&sortDirection=desc` directly and reload. The missing-book drawer stays open.
3. Press Escape and reload. The catalog URL keeps all five query parameters.
4. Open `/books/invalid/extra` and reload. A full-page error links back to the catalog.

## 4. Client image alone

```sh
docker build -t library-client .
```

The image expects an API reachable as `backend:80`, which the server's Compose stack provides. To replace the configuration without rebuilding, mount a file over `/usr/share/nginx/html/config.js` and reload the page; Nginx serves it with `Cache-Control: no-store`.

# Technical details

## What the user sees

- **Dashboard** – the total number of books (`GET /api/statistics` on each visit) and placeholder cards. On failure, **Zkusit znovu** retries.
- **Catalog** (`/books`) – server-side search by title, author or year (300 ms after typing, back to page one, URL updated without a new history entry), sorting and page size kept in the URL. While a page loads, skeleton rows keep the table steady. The toolbar holds the search, then print (and import and export for admins) as icon buttons with tooltips, and **Přidat knihu** on the right.
- **Detail** (`/books/:id`) – a drawer over the catalog with author, year, rating and annotation. Escape or the close button returns to the same catalog URL. A missing book shows **Kniha nebyla nalezena**; an unknown URL shows **Stránka nenalezena**.
- **Print** – loads all matching books in the current order, across all pages, then opens the browser print dialog.
- **Login** – **Přihlásit se** opens a dialog without leaving the page. After the identity is verified, the header shows an avatar with initials; its menu holds the full name and **Odhlásit se**.

## Administration

Sign in with the administrator account created by the server (`INITIAL_ADMIN_USERNAME`, default `admin`). Admin actions appear only after `GET /api/auth/me` confirms the identity; the server still checks every request.

- **Add or edit** – title, author's surname and publication year are required. The rating is set with five stars in half steps (click the left or right half of a star, or use the arrow keys) and can be cleared. Errors appear next to each field; a duplicate title, author and year is reported at the title. Closing a form with unsaved changes asks for confirmation; logout discards it without asking.
- **Import** – select a `books.json` file with `schemaVersion: 1` and a `books` array. A working sample is [`examples/books.json`](https://github.com/sovistem/24u-library-server/blob/master/examples/books.json) in the server repository. The dialog shows the size and item limits from `GET /api/capabilities` and, after the upload, the imported, duplicate and invalid counts with reasons per item (numbered from 1). Repeating an import is safe: stored books count as duplicates.
- **Export** – shown when `GET /api/capabilities` reports `export.enabled`. Downloads `books.json` with all books matching the current search and sort, in the import format. Results above the import item limit are refused before the request; the server also refuses oversized files (`EXPORT_LIMIT_EXCEEDED`).
- **Delete** – asks for confirmation and closes the detail. If the current page becomes empty, the catalog moves to the last page with books.

## Runtime configuration

The browser loads `/config.js` before the application bundle. Only [src/externalconfig.ts](src/externalconfig.ts) reads `window.config`; it validates the value with Valibot before the app starts.

```js
window.config = {
  apiOrigin: 'http://localhost:8080',
}
```

| Field | Required | Default in `public/config.js` | Meaning |
|---|---|---|---|
| `apiOrigin` | Yes | `http://localhost:8080` | Origin of the API; services append `/api/...` |

Use only the scheme, host and optional port, for example `https://library.example.com`: no trailing slash, path, credentials, query or fragment. In Docker Compose use the public site origin (`http://localhost:8080` by default).

| Where | How to change it |
|---|---|
| Vite (mode 1) | Edit `public/config.js`; Vite reloads it. |
| Built files (mode 3) | Replace `dist/config.js` and reload; a new build copies `public/config.js` again. |
| Docker | Set `PUBLIC_ORIGIN` for the server's Compose, or mount your own file over `/usr/share/nginx/html/config.js`. F5 is enough, no rebuild. |

The file is a public script: never put secrets in it and keep it writable only by administrators. If it is missing or invalid, the app shows a Czech configuration error naming the field, without the value.

## Project structure and naming

| Location | Responsibility | Example |
|---|---|---|
| `src/router/` | Router setup and paths | `index.ts`, `route.registry.ts` |
| `src/enums/` | Shared enums (route names, breakpoints, statuses and outcomes) | `route.enum.ts`, `auth-status.enum.ts` |
| `src/views/` | Route-level pages, loaded on demand | `BooksView.vue` |
| `src/layouts/` | Shared page layout | `AppLayout.vue` |
| `src/components/` | UI elements and forms | `BookDetailDrawer.vue`, `BookForm.vue`, `RatingInput.vue` |
| `src/components/icons/` | Inline SVG icons as components (no icon font) | `PencilIcon.vue` |
| `src/composables/` | Logic reused by several components | `confirmation.composable.ts` |
| `src/stores/` | Pinia setup stores for view data, authentication and layout | `books.store.ts` |
| `src/api/` | Shared HTTP client and errors | `api.ts`, `api-error.class.ts` |
| `src/api/services/` | One function per endpoint | `books.service.ts` |
| `src/model/dto/` | Valibot schemas and inferred API types | `book-write.request.ts` |
| `src/model/localData/` | Editable form state and validation | `book-form.data.ts` |
| `src/model/` | Shared named types with their factories | `result.type.ts`, `request-outcome.type.ts` |
| `src/model/state/` | Store state unions with their factories | `auth-state.type.ts` |
| `src/helpers/` | Shared utilities | `access-token.helper.ts`, `result.helper.ts` |
| `src/i18n/` | Czech UI messages | `cs.json` |
| `src/assets/styles/` | SCSS variables, mixins and the PrimeVue preset | `_colors.scss` |
| `src/__tests__/` | Unit and component tests | `app-root.spec.ts` |

- **Naming:** PascalCase for Vue files and types, `kebab-case.type.ts` for TypeScript files, camelCase for functions and the `Async` suffix for asynchronous ones. Import across `src` folders with `@/`.
- **Templates:** components are written in kebab-case (`<book-create-drawer>`); single-word names such as `Button` or `Dialog` stay PascalCase so they never collide with native elements. ESLint enforces this.
- **Code style:** Prettier with semicolons; ESLint requires braces on every `if`, a blank line before `return` and after blocks, and forbids `console`. Every export carries a short JSDoc comment; emits are declared one per line with a comment.
- **Data flow:** a view calls its Pinia store, the store calls a service, the service calls `api.ts` (roughly controller → application service → typed `HttpClient` in .NET). Valibot schemas play the role of DTOs with validation attributes: API responses are parsed, form data is validated in LocalData before anything is sent. Validation goes through `parseDto`, which returns a `ParseResult` (`{ success: true, data }` or `{ success: false, errors, issues }`). Form field lists and error keys are derived from the schema (`schemaLeafPaths`), so renaming a schema field cannot leave the form behind. Components may wrap a store call in `toApiResultAsync` to branch on an `ApiResult` instead of using try/catch; non-API errors still throw.
- **Named types and factories:** object shapes the app builds itself (results, outcomes, store states, form validations) get a named type instead of an anonymous `{ … }` return type, and are created only through a factory exported from the same file: `createX(props)` with one object parameter and an explicit return type, e.g. `createAuthenticatedState({ user, access })`. A variant whose only field is the discriminant may take it directly (`createPendingAuthState('anonymous')`) or nothing (`createRequestFailed()`). Shared types live in `src/model/` (store states in `src/model/state/`); a type used by one module only may stay in that module's file (as in `src/model/localData/`). Exceptions: valibot DTOs (`v.InferOutput`), framework shapes (`defineEmits`, router, PrimeVue options), service and store objects, and test fixtures.
- **Enums over string unions:** a fixed set of values that is compared or passed between files (state discriminants such as `status`, outcomes, modes) is a string enum in `src/enums/`, e.g. `AuthStatus`, `BookDetailStatus`, `RequestStatus`, `RefreshResult`, `LogoutResult`. Code and tests use the members (`AuthStatus.Anonymous`), never the raw strings. Keep literal unions for valibot DTO picklists (the schema is the source of truth), values used in one file only, and values defined by a library (PrimeVue `severity`, i18n keys). `success: true/false` results stay boolean.
- **No `any`, no type assertions:** `any` is forbidden; take `unknown` and narrow it with `instanceof`, type guards or a valibot schema. Type assertions (`as T`, `<T>x`) are forbidden too, because they silence the compiler instead of proving the type. Use guards, an explicitly typed variable (`const parsed: unknown = JSON.parse(text)`), a factory, or `assert(x instanceof T)` in tests. `as const` stays allowed. When an assertion is truly unavoidable (runtime reflection over valibot schemas, a test that feeds a forbidden value on purpose), add `// eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- <reason>` and a comment explaining why. ESLint enforces both rules.
- **Stores:** Dashboard and Books each have one setup store; the detail drawer shares the Books store. The auth and layout stores are shared by the whole app.

## Styles

- **Colours:** defined once in [_colors.scss](src/assets/styles/abstracts/_colors.scss) with base, hover and pressed shades (`color.adjust`). The PrimeVue preset maps the primary scale to them; secondary buttons are white with a primary border and text.
- **Font:** Inter Variable is served from the same origin (Latin and extended Latin subsets for Czech). Its [license](public/licenses/inter.txt) ships with the build. Fallback: `system-ui, sans-serif`.
- **Spacing:** `var(--library-space-N)` in steps of 0.25rem (1, 2, 3, 4, 5, 6, 8, 10 and 12); `--library-space-4` is 1rem.
- **Responsive layout:** widths live in [the breakpoint map](src/assets/styles/abstracts/_breakpoints.scss). Write styles for small screens first and widen them with mixins:

```scss
@use '@/assets/styles/abstracts/breakpoints' as bp;

.toolbar {
  display: grid;

  @include bp.breakpoint-up(md) {
    display: flex;
  }
}
```

`breakpoint-up(md)` starts at 768px; `breakpoint-down(md)` applies strictly below it. `--breakpoint-xs` to `--breakpoint-xxl` on `:root` serve JavaScript; `AppLayout` applies the current `bp-*` class from the layout store, which uses one shared ResizeObserver.

## Authentication and sessions

- **Startup:** the public catalog opens immediately while Pinia checks the session. A stored access token is verified with `GET /api/auth/me` only. If it is missing, expired or rejected, the client tries one cookie-based `POST /api/auth/refresh`. A 401 there is normal for visitors; a network failure leaves authentication "unavailable" without signing out.
- **Requests:** the access token is sent as `Authorization: Bearer` only to the listed protected endpoints. Login, refresh and logout send cookies and `X-CSRF-Protection: 1`. After a 401 from a protected request, the client refreshes once and repeats the request only in the same session; writes are never repeated after a timeout.
- **Tabs:** one Web Lock (`library-auth`) coordinates login, refresh and logout across tabs; other tabs follow changes through the `storage` event. Logout in one tab signs out the others. Without Web Locks, coordination stays within each tab.
- **Storage (demo decision D-39):** localStorage holds only the access token and its absolute expiry; the refresh token stays in an HttpOnly cookie. Same-origin scripts could read the access token, so reassess this before production use.

## Nginx image

- `/api` and `/api/…` go unchanged to `backend:80`, including cookies, auth headers, multipart uploads up to 6 MB and error responses.
- Client routes such as `/books/{id}` fall back to `index.html`. Missing files with an extension return 404, not the app.
- `/assets/` is cached for a year as immutable; `index.html` uses `no-cache` and `/config.js` uses `no-store`.
- The CSP allows same-origin scripts only. Styles need `'unsafe-inline'` because PrimeVue injects its theme as `<style>` elements.

## Tests and checks

| Command | Purpose |
|---|---|
| `npm run type-check` | Check application, tooling and test types |
| `npm run test:unit -- --run` | Run Vitest once in jsdom |
| `npm run test:unit` | Run Vitest interactively |
| `npx --no-install eslint .` | Check ESLint rules without fixing |
| `npx --no-install oxlint .` | Check Oxlint rules without fixing |
| `npm run build-only` | Build `dist/` without the type check |
| `npm run build` | Type check and build in parallel |
| `npm run preview` | Serve the last build |
| `npm audit --omit=dev` | Check production dependencies |
| `npm audit` | Include development dependencies |

**Commands that edit files:** `npm run lint` applies Oxlint and ESLint fixes and `npm run format` rewrites `src/` with Prettier. Review the diff before committing.

**Last verification (22 December 2026):** a clean install from the lockfile passed both linters, the type check, all 213 tests, the build and the production audit (zero findings). The full audit reports five moderate findings in development tooling under `@vue/test-utils`; no forced fix was applied. The Nginx image was last checked against the local API in a container and in headless Chrome without CSP violations on 18 December 2026.

## Known limitations

- Admin flows (add, import, export, edit, delete, two tabs, session expiry while editing) are covered by tests with a mocked API; a manual pass against the live API is listed in the implementation plan.
- A later edit overwrites earlier changes by another administrator; the API has no version check.
- The access token in localStorage (D-39) is a demo trade-off, see [Authentication and sessions](#authentication-and-sessions).

## Troubleshooting

| Symptom | Check |
|---|---|
| Blank page | Run the checks in [Check the installation](#check-the-installation). In a production build, check that the files under `/assets/` load. |
| Czech configuration error | Check `config.js`: `apiOrigin` without a trailing slash or path, then reload. |
| Data areas show an error | Is the API running? `curl -fsS http://localhost:8080/api/statistics` |
| Vite reports an occupied port | Another instance (terminal or WebStorm) already uses port 10000; stop it. |
| API works in curl but not in the browser | Open the app as `http://localhost:10000` exactly; other origins need both server allowlists (see [1. Local development](#1-local-development)). |
| Login fails in Docker on another port | `PUBLIC_ORIGIN` must match the address in the browser; set it for the server's `setup.sh`. |
