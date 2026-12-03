<div align="center">

<img src="public/notinha-favicon.png" alt="" width="72">

# Notinha

**Photograph a grocery receipt. Know what you spend, how prices move and what to buy next.**

[![CI](https://github.com/tcunha2004/notinha_fe/actions/workflows/ci.yml/badge.svg)](https://github.com/tcunha2004/notinha_fe/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)

[Live app](https://notinhapp.com.br) · [Backend repository](https://github.com/tcunha2004/notinha_api) · [Quick start](#quick-start)

<br>

<img src="docs/screenshots/home.jpg" alt="Home screen with the month's spending and the smart list card" width="23%">
<img src="docs/screenshots/smart-list.jpg" alt="Smart shopping list with the cheapest store" width="23%">
<img src="docs/screenshots/purchase.jpg" alt="Purchase detail with every line item" width="23%">
<img src="docs/screenshots/categories.jpg" alt="Spending by category over the last six months" width="23%">

<sub>Screenshots use sample data. The app's interface is in Brazilian Portuguese.</sub>

</div>

---

Notinha reads Brazilian supermarket and pharmacy receipts (NFC-e) from a photo and keeps your purchase and price
history. This repository is the web app; the AI reading pipeline and data live in
[notinha_api](https://github.com/tcunha2004/notinha_api).

## Features

- **Snap and send** — in-app camera on phones, file picker on desktop, with live reading progress and cancel.
- **Review and fix** — correct totals and line items, or re-send a better photo of the same receipt.
- **Spending insights** — monthly total, purchases by month and six months of spending by category.
- **Price history** — how each product's price changes between purchases and brands.
- **Lista Inteligente** — what you are likely running out of, and which store is cheapest for it.
- **Works inside the market** — an offline app shell keeps the shopping list usable without signal.
- **Light and dark themes**, responsive from phone to desktop.

## Tech stack

| Area    | Tools                                                                 |
| ------- | --------------------------------------------------------------------- |
| App     | React 19, TypeScript (strict), React Router (data router), Vite       |
| UI      | Tailwind CSS 4 with custom design tokens, lucide-react, Archivo font  |
| Offline | Hand-written service worker, no extra dependency                      |
| Auth    | Google Identity Services + `HttpOnly` session cookie from the API     |
| Quality | Vitest, Testing Library, ESLint, Prettier, GitHub Actions             |

## Quick start

**Prerequisites:** Node.js (LTS), [pnpm](https://pnpm.io), a Google OAuth client ID with
`http://localhost:5173` as an authorized JavaScript origin, and
[notinha_api](https://github.com/tcunha2004/notinha_api#quick-start) running locally with `COOKIE_SECURE=false`.

```bash
git clone https://github.com/tcunha2004/notinha_fe.git
cd notinha_fe
pnpm install
cp .env.example .env   # fill VITE_GOOGLE_CLIENT_ID (same ID as the API's GOOGLE_CLIENT_ID)
pnpm dev               # http://localhost:5173
```

| Variable                | Required | Description                                                       |
| ----------------------- | -------- | ----------------------------------------------------------------- |
| `VITE_GOOGLE_CLIENT_ID` | yes      | Google OAuth client ID                                            |
| `API_PROXY_TARGET`      | no       | Where dev/preview forward `/api` (default `http://localhost:8000`) |

| Script           | What it does                  |
| ---------------- | ----------------------------- |
| `pnpm dev`       | Dev server with the API proxy |
| `pnpm test`      | Vitest                        |
| `pnpm lint`      | ESLint                        |
| `pnpm typecheck` | `tsc --noEmit`                |
| `pnpm format`    | Prettier                      |
| `pnpm build`     | Production build in `dist/`   |
| `pnpm preview`   | Serve the build locally       |

## Architecture

### Same-origin `/api` proxy

The browser never calls the API's own address. Every request goes to this app's origin under `/api` (`API_BASE` in
`src/services/api.ts`) and the host forwards it **without** the prefix (`/api/auth/me` → `/auth/me`). The session
cookie stays first-party (`SameSite=Lax`) and the API needs no CORS. In dev and preview, `vite.config.ts` does the
forwarding.

### Sending a receipt

Reading takes tens of seconds, so no request waits for the AI: `POST /invoice/upload_invoice` answers 202 with a
job id, the Processing screen polls `GET /invoice/jobs/{id}` every 1.5 s (up to 5 minutes), and Cancelar calls
`POST /invoice/jobs/{id}/cancel`. The photo (JPG/PNG, up to 10 MB) is sent as is, so the host's request-size limit
must allow it.

### Offline app shell

<details>
<summary>How the service worker behaves</summary>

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

</details>

## Routes

| Route                    | Screen                                                                 |
| ------------------------ | ---------------------------------------------------------------------- |
| `/login`                 | Sign in with Google                                                    |
| `/`                      | Início (home)                                                          |
| `/scan`                  | Enviar nota (camera)                                                   |
| `/scan/processing`       | Reading progress                                                       |
| `/purchases`             | Compras                                                                |
| `/purchases/:id`         | Purchase detail; sheets at `items/:itemId`, `total` and `delete`       |
| `/purchases/:id/review`  | Review of a just-read receipt, with the same sheets                    |
| `/products`              | Produtos; `/products/:productKey` opens the price history              |
| `/categories`            | Spending by category                                                   |
| `/smart-list`            | Lista Inteligente                                                      |
| `/privacidade`, `/termos` | Public privacy policy and terms of use                                |

## Project structure

```
src/
  app/          router, route loaders and actions, AppShell (tab bar / sidebar)
  pages/        one component per screen and sheet
  components/
    ui/         generic primitives (Button, Card, Sheet, TopBar…)
    domain/     Notinha pieces (PurchaseRow, ItemRow, SmartListCard, TabBar…)
  services/     API access
  lib/          pt-BR formatting, money math in cents, categories, smart list helpers
  styles/       Tailwind and design tokens (@theme)
  sw/           service worker
  types/        API types (snake_case, mirroring the backend)
  mocks/        test fixtures
```

## Deployment

`pnpm build` produces a static site in `dist/`. The host must:

1. forward `/api/*` to the API without the prefix;
2. fall back to `index.html` for unknown paths, with static files (including `/sw.js`) taking priority;
3. not cache `index.html` and `sw.js` for long;
4. accept uploads of up to 10 MB.

Production runs on [Caddy](https://caddyserver.com); the full setup is in
[`notinha_api/deploy`](https://github.com/tcunha2004/notinha_api/tree/master/deploy): copy `dist/` into `deploy/site/`
on the server.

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

## Credits

Category photos from [Unsplash](https://unsplash.com/license) ([sources](public/categories/photos/CREDITS.md)),
category icons from Noto Emoji ([Apache 2.0](public/categories/LICENSE)) and the Archivo font under the
[SIL OFL](public/fonts/OFL.txt).
