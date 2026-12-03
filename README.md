# Concord — Discord clone on Cloudflare Workers

A Next.js App Router chat application backed by PostgreSQL and Drizzle. The same code runs on a normal Node server and on Cloudflare Workers through **OpenNext**. No UI or API changes are required to switch runtimes.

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
