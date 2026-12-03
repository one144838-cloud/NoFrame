# Concord — Discord clone on Cloudflare Workers

A Next.js App Router chat application backed by PostgreSQL and Drizzle. The same code runs on a normal Node server and on Cloudflare Workers through **OpenNext**. No UI or API changes are required to switch runtimes.

## Cloudflare says “This uploader does not yet support projects that require a build process”

**Do not upload this project folder, `public/`, `.next/`, or `.open-next/`.** Concord needs server-side login and chat APIs. Removing `wrangler.jsonc` or uploading just the static assets would not deploy those APIs.

### Dashboard upload: drag the `concord-upload/` folder (or the prebuilt ZIP)

**Never drop the project root, `public/`, `.next/`, or `.open-next/`.** The error “*This uploader does not yet support projects that require a build process*” means a Wrangler config or other source file was staged. Upload only one of these two:

- The **`concord-upload/` folder** in the project root (drag the folder itself into the upload window), or
- **`concord-pages.zip`** — available at `/downloads/concord-pages.zip` in the preview, or regenerated with Node 22.14+ via `npm ci && npm run cf:package` (outputs `dist/concord-pages.zip` and refreshes `concord-upload/`).

Both contain the same precompiled site: an Advanced Mode `_worker.js`, `_routes.json`, and public assets — no `wrangler.jsonc`, `package.json`, `.env`, source, or local credentials. Cloudflare does not build anything.

1. In **Workers & Pages**, select **Create application → Pages → Direct Upload / Drag and drop your files**. Select **Pages**, not the Workers **Upload static files** flow. For an existing Pages Direct Upload project, use **Create a new deployment**.
3. In the Pages project's **Settings → Runtime / Functions**, use compatibility date **2026-12-03** or later and enable **`nodejs_compat`**. Set this for the environment you are deploying (Production or Preview).
4. In **Settings → Variables and Secrets**, add **`DATABASE_URL` as an encrypted secret** with your hosted PostgreSQL provider's TLS connection string. Alternatively, bind a cache-disabled Hyperdrive configuration as **`HYPERDRIVE`**. Never upload `.env` or supply a `127.0.0.1` database URL to a deployed site.
5. Use an existing Concord database, or initialize a **new, empty** database by running `concord-schema.sql` (in `dist/` or at `/downloads/concord-schema.sql` in the preview) in your provider's SQL editor. This SQL contains schema only; it is not part of the upload folder. Do not run it over an existing schema. Source-based setup with `npm run db:push` is also supported.
6. Upload **only the `concord-upload/` folder or `concord-pages.zip`** (either has `_worker.js` at its root), and deploy. If you cannot access project settings until the first upload, create the Pages project with a placeholder `index.html` first, then apply the settings and deploy the ZIP. **Redeploy after changing bindings or compatibility flags.**
7. Visit `/api/health` on the `pages.dev` address, then open `/` and register or sign in. An empty production database has no demo accounts. A successful health response confirms the database connection; successful registration also confirms the schema.

For a source download, the ready-to-upload ZIP and separate schema are also in `public/downloads/`. To refresh those downloadable copies after changing the app, run `npm run cf:package -- --preview-download`. Normal packaging writes only `dist/`.

The ZIP contains a compiled Pages Advanced Mode `_worker.js`, routing rules, and public assets. Cloudflare does **not** need to install packages or compile Next.js. It contains no local database, demo seed, source project, Wrangler config, or local credentials. Updating the app means generating and uploading a new ZIP; keep the same database for persistent data.

### Existing Worker or a `workers.dev` address: use Wrangler

The Workers static uploader is not a substitute for the Workers CLI. From the project root, install dependencies (`npm ci`), authenticate (`npx wrangler login`), and configure the hosted database as described below. Run **`npm run deploy`** to build and publish. Equivalently, run **`npm run cf:build` followed by `npx wrangler deploy`**. No dashboard upload is involved. `npm run upload` uploads a *Worker version*; it does not produce a dashboard ZIP.

[Cloudflare Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) · [Pages Advanced Mode](https://developers.cloudflare.com/pages/functions/advanced-mode/)

## Local development

1. Install dependencies: `npm install`.
2. Copy `.env.example` to `.env` and set `DATABASE_URL` to a PostgreSQL database.
3. Apply the schema: `npm run db:push`.
4. Optionally seed demo communities: `npm run db:seed`.
5. Start the app: `npm run dev`.

The seed is non-destructive by default: it skips databases that already contain users. `npm run db:seed -- --reset` explicitly wipes and reseeds all application tables. Demo credentials are `nova@concord.app` / `concord123`; do not use that public account in a production deployment.

## Cloudflare Workers

### Build and preview

- `npm run cf:build` — builds Next.js and generates `.open-next/worker.js` plus static assets.
- `npm run preview` — builds and runs the Worker locally with Wrangler/workerd.
- `npm run cf:typegen` — regenerates `cloudflare-env.d.ts` from `wrangler.jsonc`.
- `npm run deploy` — builds and deploys to your Cloudflare account.
- `npm run upload` — builds and uploads a version without activating it.

For the Workers preview, copy `.dev.vars.example` to `.dev.vars` and set `DATABASE_URL` to a database reachable from your machine. `.dev.vars` is ignored by Git. The standard `npm run dev` path remains available and uses the same database configuration.

### Database setup

Use a hosted PostgreSQL database reachable from Cloudflare (for example Neon, Supabase, or a self-hosted public/TLS endpoint). The sandbox's `127.0.0.1` database is **not** reachable from a deployed Worker.

**Recommended: Hyperdrive**

1. Create a configuration, disabling query caching so chat, sessions and presence stay fresh:
   `npx wrangler hyperdrive create concord-db --connection-string="$DATABASE_URL" --caching-disabled`
2. Add the returned ID to `wrangler.jsonc`:

   ```json
   "hyperdrive": [
     { "binding": "HYPERDRIVE", "id": "YOUR_HYPERDRIVE_ID" }
   ]
   ```

3. Run `npm run cf:typegen` after changing bindings.
4. For local Hyperdrive emulation, set `CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE` to your local/direct database URL. Do not put credentials in `wrangler.jsonc`.

The app prefers `HYPERDRIVE.connectionString` when that binding exists. Worker-side clients are short-lived and never shared across requests; Hyperdrive manages the origin connection pool. Disable Hyperdrive query caching for this app because chat and read states require immediate read-after-write consistency.

**Direct PostgreSQL fallback**

Hyperdrive is optional. Set a Worker secret instead:

`npx wrangler secret put DATABASE_URL`

Use a TLS-enabled URL from your provider. The database must allow connections from Cloudflare. Do not commit credentials; `.env` and `.dev.vars` are ignored.

**Schema and seed**

Run `npm run db:push` from a trusted machine using the provider's direct `DATABASE_URL`. Drizzle Kit reads that environment variable; it does not use the Worker binding. Seeding is optional and intended for development/demo databases.

### Deploy

1. Run `npx wrangler login` (or configure Cloudflare credentials in CI).
2. Configure Hyperdrive or the `DATABASE_URL` secret above.
3. Run `npm run deploy`.

For Cloudflare Git integration, use `npm run cf:build` as the build command and `npx opennextjs-cloudflare deploy` as the deploy command. The Worker name is `concord` in `wrangler.jsonc`; change it if that name is unavailable in your account.

### Runtime details

- `wrangler.jsonc` targets `.open-next/worker.js` and serves `.open-next/assets` through the `ASSETS` binding.
- Node compatibility is enabled for `pg` and `node:crypto` (password hashing/session tokens).
- `open-next.config.ts` uses a read-only static-assets incremental cache. This app has no ISR/on-demand revalidation, so **R2 and D1 are not required**. Add R2/queue/tag-cache bindings if you later introduce revalidation.
- Dynamic API responses are `private, no-store`; session cookies are `HttpOnly`, `SameSite=Lax`, and `Secure` on HTTPS requests.
- `/api/health` checks PostgreSQL and returns HTTP 503 if unavailable.

## Validation

- `npx next typegen`
- `npm exec tsc -- --noEmit --pretty false`
- `npm run build`
- `npm run cf:build`
- `npx wrangler deploy --dry-run` (validates the Worker without deploying)

The existing UI, chat, reactions, replies, search, voice presence, and account features are unchanged.
