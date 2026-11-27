# Deploying GateFlow

The web app is a static PWA. The API is a stateless Node service backed by PostgreSQL.

```
Browser ──HTTPS──▶ app.example.com   (static: Vercel / Netlify / S3 + CloudFront)
        └─HTTPS──▶ api.example.com   (Node: Render / Railway / Fly / ECS / Azure App Service)
                        └──▶ Managed PostgreSQL (Neon / RDS / Azure Database)
                        └──▶ Object storage (S3 / Cloudinary) for visitor photos
```

Keep the app and API on the **same site** (for example `app.example.com` and `api.example.com`). The refresh cookie is `SameSite=Strict`, so it is not sent across different registrable domains.

## 1. Database

1. Create a managed PostgreSQL 15+ database with TLS enabled.
2. Set `DATABASE_URL` (include `?sslmode=require` where needed).
3. Run migrations on every deploy, before the new version starts:
   ```bash
   cd server && npx prisma migrate deploy
   ```
4. Run the seed once to create permissions, roles and plans. In production this needs an explicit opt-in, and creates sample tenant data unless an `NWT` organization already exists. For a clean production install, either create the first Super Admin with your own script or seed and then delete the sample tenant.
   ```bash
   ALLOW_PROD_SEED=true npm run db:seed
   ```

## 2. API (`server/`)

Build: `npm ci && npm run build` · Start: `npm start` · Health check path: `/api/health`.

| Variable | Notes |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | Provided by the host |
| `DATABASE_URL` | Managed Postgres URL |
| `CORS_ORIGINS` | `https://app.example.com` (comma-separated list) |
| `APP_URL` | `https://app.example.com` — used in emails and reset links |
| `API_PUBLIC_URL` | `https://api.example.com` — prefixes signed photo URLs when the API is on its own origin |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `FILE_URL_SECRET` | 48+ random bytes each. The server refuses to start with placeholder values. |
| `STORAGE_DRIVER` | `local` writes to disk (needs a persistent volume). Implement `s3` / `cloudinary` in `services/storage.ts` for multi-instance deployments. |
| `EMAIL_PROVIDER`, `SMS_PROVIDER`, `WHATSAPP_PROVIDER` | Plug providers into `services/notifications.ts` |

Running multiple instances:

* Move `src/jobs/scheduler.ts` to a single worker or a queue so jobs don't run on every node.
* `express-rate-limit` uses in-memory counters. Use a Redis store behind a load balancer.
* `trust proxy` is set to 1. Adjust it to match your proxy chain so `req.ip` (audit logs, rate limits) is correct.

## 3. Web app (`client/`)

Build: `npm ci && npm run build` → deploy `client/dist`.

| Variable | Notes |
|---|---|
| `VITE_API_URL` | `https://api.example.com/api` |
| `VITE_ENABLE_DEMO` | `false` to hide Guest/Demo mode in production |
| `VITE_GUEST_ONLY` | `true` for static hosting with no API: hides account sign-in, visitors continue as a guest. Ignored when `VITE_API_URL` is set. |
| `VITE_APP_VERSION` | Shown on System Health |

SPA hosting requirements:

* Rewrite all paths to `/index.html` (for Vercel: `{"rewrites":[{"source":"/(.*)","destination":"/"}]}`).
* Serve `sw.js` with `Cache-Control: no-cache` so update prompts appear promptly.
* Serve over HTTPS. Camera capture and QR scanning need a secure context.

### GitHub Pages (demo site)

GitHub Pages serves static files only, so it can host the web app but not the API. The published site is therefore a **guest-only** build (`VITE_GUEST_ONLY=true`, set by the deploy script): the sign-in form is replaced by **Continue as guest**, which opens every workspace and platform screen on sample data kept in the browser tab. **Explore demo by role** is still there for seeing one role's view.

Signing in with an account needs the API hosted elsewhere. Run the deploy with `VITE_API_URL=https://<api-host>/api` set and the build keeps account sign-in (the guest-only flag is ignored). The API then also needs `CORS_ORIGINS=https://<owner>.github.io` and a refresh cookie that works across sites; see the same-site note at the top of this guide.

```bash
cd client
npm run deploy:pages              # build + publish to the gh-pages branch
npm run deploy:pages -- --build   # build only, output in client/dist
```

The script reads the repository from the git remote, builds with `VITE_BASE_PATH=/<repo>/`, adds a `404.html` copy of the app shell so deep links load, and force-pushes the build to `gh-pages`. The site is served at `https://<owner>.github.io/<repo>/`.

## 4. Pre-launch checklist

- [ ] Secrets generated and stored in the host's secret manager (never committed)
- [ ] `prisma migrate deploy` runs in the release step
- [ ] `/api/health` wired to the load balancer
- [ ] Error logging (Sentry or similar) added in `middleware/errors.ts` and `components/common/States.tsx#ErrorBoundary`
- [ ] Object storage driver implemented, or a persistent volume mounted for `UPLOAD_DIR`
- [ ] Email provider configured (password resets and invitations depend on it)
- [ ] Organization retention periods reviewed with your privacy officer
- [ ] `VITE_ENABLE_DEMO=false`, unless the public demo should be available
- [ ] Database backups and point-in-time recovery enabled
