# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Súmate is a crowdfunding web app, built as an academic project (Ingeniería Web I). UI text, API messages, DB columns and most identifiers are in Spanish; amounts are in bolivianos (Bs).

## Commands

The full stack runs through Docker Compose, from the repo root:

```bash
docker compose up --build        # app :3000, gateway :3001, MySQL :3307 on the host
docker compose logs -f app       # also shows the activation-email preview URLs
docker compose up --build -V     # after changing a package.json (renews the anonymous node_modules volumes)
docker compose down -v           # drops the DB volume so db/*.sql runs again on next start
```

- Both services bind-mount their source and run under `nodemon -L`, so code edits don't need a rebuild.
- `db/*.sql` only runs when the `mysql-data` volume is empty. Existing databases are upgraded at startup by `src/dbConnection/migrations.js` (and `initDB` in `gateway/src/db.js`), which must stay idempotent. A schema change goes in both the SQL file and the migration.
- To run a service without Docker, use `npm run dev` in `src/` or `gateway/` with a `.env` there (variables are listed in `docker-compose.yml`). The password variable differs: `DB_PASS` in `src`, `DB_PASSWORD` in `gateway`. Both need `WEBHOOK_SECRET` (same value), and `src` needs `JWT_SECRET`; they refuse to start without them, and with `NODE_ENV=production` they also reject the public defaults from Compose. In production the MySQL public key is not fetched without TLS, and there is no env var for the `ssl` option yet, so that has to be added before deploying.
- There are no tests, linter or build step (`npm test` is a stub that fails).
- Seeded logins: `admin@sumate.com` (admin) and `jcgm@crowfunding.com` (user), both with password `123456`.

## Architecture

Two independent Node services share one MySQL server, with a database each:

- **`src/`**: main app. CommonJS, Express 5, database `sumatecrowfunding`. Serves the JSON API under `/api/*` and the static frontend from `src/public`. Flow is `routes/` → `controllers/`, with raw SQL in the controllers through the shared `mysql2/promise` pool in `dbConnection/connection.js`; there is no model or service layer. Handlers have no try/catch: Express 5 forwards rejections to `middlewares/errores.js`. Throw `HttpError(status, message)` for expected failures; responses use `{ message }`. Use `db.transaccion(fn)` for multi-statement writes.
- **`gateway/`**: simulated payment gateway. ES modules, Express 4, database `gateway`. Its `public/` page plays the role of the payer's bank app: scan the QR or paste the payment ID, then confirm.

### Donation flow (spans both services)

1. `cobro-cantidad.html` → `cobro.html` → `POST /api/pagos/crear`. `paymentController` creates the payment through `GATEWAY_URL` and stores it in the app's own `pagos` table (the gateway has a separate `pagos` in its database).
2. The browser loads the QR image straight from the gateway, so `PUBLIC_URL` must be reachable by the browser and end in `/`. The QR contains only the payment UUID. `cobro.js` polls `/api/pagos/estado/:id` every 3 s.
3. Confirming in the gateway UI (unauthenticated by design: it simulates the bank) marks the payment `CONFIRMED`, then `gateway/src/webhook.js` posts to `CONFIRMATION_HOOK_ENDPOINT` with `X-Signature: t=<unix>,v1=<hmac>`. The HMAC covers the raw body, which `express.json`'s `verify` saves as `req.rawBody`.
4. In one transaction, the webhook locks the `pagos` row, updates `proyectos.monto_recaudado` (and sets `estado_campana = 'finalizada'` at the goal), inserts into `donaciones` and marks the payment `confirmado`. Keep the `proyectos` update before the insert: the reverse order deadlocks concurrent donations.

Failed notifications keep `notificado = 0` and are retried every 15 s; 404 and 409 are treated as final. The gateway rejects payments older than 15 minutes, and `eliminarProyecto` relies on that by refusing to delete projects with payments newer than 30 minutes.

### Project state

A project has two separate state columns in `proyectos`:

- `estado_aprobacion` (moderation): `borrador` → `en_revision` → `publicado` | `observado` | `rechazado`. Editing a project always sends it back to `en_revision`. `observado` carries the admin's feedback in `observaciones_admin`.
- `estado_campana` (fundraising): `no_iniciada` → `en_progreso` ⇄ `en_pausa` → `finalizada`. The owner controls it from "Mis proyectos" once the project is published.

The public listing shows projects that are `publicado` and not `en_pausa`. The API enforces the transitions: owners can edit or submit only `borrador`/`observado` projects, and admins can only moderate projects that aren't yet `publicado` or `rechazado`. Unpublished projects return 404 to anyone but the owner and admins.

### Auth

Login sets a JWT in the `sumate_token` cookie (HttpOnly, SameSite=Strict, 8 h). `middlewares/auth.js` provides `sesionOpcional`, `requiereSesion` and `requiereAdmin`, and reloads the user and role from the database on every request; `middlewares/proyecto.js` checks ownership and loads `req.proyecto`. Take the user from `req.usuario`, never from the request. The `usuario` object in `localStorage` is only for display and page redirects.

There is no CORS and no urlencoded body parser on purpose: together with SameSite they are the CSRF protection.

Activation emails go to an Ethereal test account and are never really delivered; the preview URL is in the register response and the app logs.

### Frontend

Plain HTML/CSS/JS with no bundler: each page in `src/public` has its own script in `js/` and usually its own stylesheet in a `css/` subfolder. `js/navbar.js` fills in the header links and user actions according to the stored user on every page except login and register, but the header markup itself is duplicated in each HTML file. Pages that call protected endpoints also load `js/api.js` and use `apiFetch`, which redirects to login on a 401.

### Images

Multer saves uploads to `src/public/uploads` (JPG, PNG, WEBP or GIF, 5 MB each; the extension comes from the MIME type), and `proyectos` stores up to four `/uploads/...` paths in `imagen_url`, `imagen2_url`, `imagen3_url` and `imagen4_url`. Creating sends one `imagenes` array; editing sends separate `imagen1`–`imagen4` fields so slots can be replaced individually. The seed data references files committed in that folder.
