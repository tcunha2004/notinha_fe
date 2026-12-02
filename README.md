# Notinha · frontend

Web app where you photograph a grocery receipt (Brazilian NFC-e), an AI reads the store and every line item,
and the app keeps your purchase and price history. This repo is **only the frontend**; the backend
(`notinha_api`, FastAPI + LangGraph) lives elsewhere.

> **Current scope:** auth is real (Sign in with Google, then an `HttpOnly` session cookie issued by the API).
> Purchases are still mocked behind `src/services/purchases.ts`. Swap that module for real API calls;
> components never import mocks directly. No camera or persistence yet.

## Run

The API and Redis must be running for login to work: `docker compose up -d` in the parent folder
(`~/dev/notinha/`), then start `notinha_api` (see its README).

```bash
pnpm install
cp .env.example .env   # fill VITE_GOOGLE_CLIENT_ID (same client ID as the API's GOOGLE_CLIENT_ID)
pnpm dev          # http://localhost:5173 (also forwards /api to the API, see below)
pnpm lint         # ESLint
pnpm typecheck    # tsc --noEmit (strict)
pnpm test         # Vitest: route smoke tests + money/formatting checks
pnpm build        # production build in dist/
```

The API must run with `COOKIE_SECURE=false` locally (plain http); see the API's `.env.example`.

## API access: same-origin `/api` proxy

The browser never talks to the API's own address. Every call goes to **this app's origin under `/api`**
(`API_BASE` in `src/services/api.ts`), and the host forwards `/api/*` to the API **without** the `/api`
prefix (`/api/auth/me` becomes `/auth/me`). That makes the `session` cookie first-party, so
`SameSite=Lax` works with the frontend and the API on different domains, and the API needs no CORS.
The API's origin must stay out of the browser: don't put it in any frontend env var or URL.

- **Dev and `pnpm preview`:** `vite.config.ts` does this for you. It forwards to
  `http://localhost:8000`; set `API_PROXY_TARGET` in `.env` to use another API.
- **Production:** the host must do the same. There is no host config in this repo yet, so paste one of
  these in the repo root, replacing `https://API_HOST` with the API's real origin (no trailing slash).
  Keep the SPA fallback after the `/api` rule.

Vercel (`vercel.json`):

```json
{
  "rewrites": [
    { "source": "/api/:path*", "destination": "https://API_HOST/:path*" },
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

Netlify (`netlify.toml`):

```toml
[[redirects]]
  from = "/api/*"
  to = "https://API_HOST/:splat"
  status = 200
  force = true

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

Netlify (`public/_redirects`, alternative to the TOML):

```
/api/*  https://API_HOST/:splat  200!
/*      /index.html              200
```

Proxies cut slow requests (a few tens of seconds, depending on the host and plan), so no request here waits
for the AI. Sending a receipt is a short `POST /invoice/upload_invoice` that answers 202 with a job id; the
Processing screen then polls `GET /invoice/jobs/{id}` every 1.5 s (real steps, up to 5 minutes), and Cancelar
calls `POST /invoice/jobs/{id}/cancel`. The API must run on a host that keeps working after it has answered (see
the API README).

The photo travels in that one `POST` (up to 10 MB, checked in `Scan`), so also check the host's proxy
request-size limit when choosing it. The photo is **not** shrunk in the browser: the original is what is stored
and shown later, and the hosts are not chosen yet. If the host refuses the size (413), the screen says the photo
is too big and offers another one; lower the 10 MB limit or add a resize step if that happens in practice.

## Offline app shell (service worker)

`src/sw/sw.ts` is built into `dist/sw.js` by the `serviceWorker` plugin in `vite.config.ts` and registered by
`src/main.tsx` **only in production builds** (no dependency, nothing runs in `pnpm dev`). So the app opens without
signal, e.g. to use the Lista Inteligente inside the market:

- It keeps `index.html`, every built file (including the `vendor` chunk), the self-hosted fonts and the category
  photos/icons. Page navigations are network first (4 s limit, for weak signal) with the `index.html` of the
  same build as the fallback; those files are cache first. Nothing else is cached.
- **It never touches `/api`** (`API_BASE`): the API is not cached or answered by the worker, not even when
  `/api/...` is opened as a page. The rule is in `src/sw/routing.ts`; keep it in sync with `API_BASE`.
- Each build has its own cache (`notinha-shell-<build>`). The new worker installs, takes over right away and
  deletes the older caches, so a deploy never leaves anyone on old files.
- Without network, the session check falls back to the last user the API confirmed (`notinha:user` in
  localStorage, removed on a 401 or on logout). The API still decides on every request. The Lista Inteligente
  renders from its saved copy; the other tabs say there is no connection.
- Hosting: serve `/sw.js` from the site root as a file (static files must win over the SPA fallback), and don't
  cache it for long (the default `no-cache`-style behavior of Vercel and Netlify is right).

Stack: React 19, TypeScript (strict), Vite, React Router (data router), Tailwind CSS v4, lucide-react.

## Structure

```
src/
  app/          router.tsx (routes), loaders.ts (route data), AppShell (tab bar / sidebar)
  pages/        one component per screen (Home, Scan, Processing, Review, EditItemSheet, Purchases, PurchaseDetail)
  components/
    ui/         generic iOS-style primitives (GlassButton, Button, Card, ListRow, Sheet, SegmentedControl…)
    domain/     Notinha-specific pieces (PurchaseRow, ItemRow, SummaryCard, MockReceipt, TabBar, Sidebar…)
  services/     data access (mocked today, API tomorrow)
  mocks/        mock purchases
  types/        API types (snake_case, mirroring the backend schema)
  lib/          formatting (pt-BR currency/dates), money math in cents, cn()
  styles/       Tailwind + design tokens (@theme) + glass utilities
```

## Routes

| Route                                 | Screen                                              |
| ------------------------------------- | --------------------------------------------------- |
| `/login`                              | Entrar com Google (redirects to `/` when logged in) |
| `/`                                   | Início                                              |
| `/scan`                               | Enviar nota (camera; drag-and-drop on desktop)      |
| `/scan/processing`                    | Lendo a nota (auto-advances after 2.5s)             |
| `/purchases/:id/review`               | Nota lida                                           |
| `/purchases/:id/review/items/:itemId` | Editar item (sheet over the review)                 |
| `/purchases`                          | Compras                                             |
| `/purchases/:id`                      | Detalhe da compra (items also open the edit sheet)  |

`/scan` opened with `state.reread` (`{ id, label }`, set by "Ler a nota de novo" on the purchase detail) shows which
purchase is being read again and sends the photo with `replace_purchase_id`: the API replaces that purchase if the
read succeeds. Scan and Processing replace their history entries then, so Back never lands on the replaced purchase.

## Design notes

- Every color, font size and radius is a token in `src/styles/index.css` (Tailwind's default palette is
  disabled on purpose). Dark mode = redefine the tokens.
- Archivo is self-hosted (`public/fonts/`, latin subset, SIL OFL license included): no request leaves for Google.
- The build splits `node_modules` into a `vendor` chunk (`vite.config.ts`). Routes are deliberately not lazy-loaded, so the
  service worker can precache everything.
- Purchases are loaded **once** by the `shell` route (`purchasesLoader` in `loaders.ts`) and read by Início, Compras,
  Produtos and Categorias with `usePurchases()`: a tab change doesn't fetch them again, any action (edit, delete) does.
- Breakpoints: < 768px phone layout (matches Figma), 768px+ centered 640px column, 1024px+ glass sidebar,
  two-column detail/review and a centered edit dialog.
- TypeScript is pinned to 6.0: `typescript-eslint` doesn't support the TS 7 native compiler yet.
