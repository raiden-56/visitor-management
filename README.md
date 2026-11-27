# GateFlow — Visitor Management System

*Smarter visitor experiences. Safer workplaces.*

GateFlow is an installable web app (PWA) for registering, approving, admitting and auditing visitors across multi-tenant organizations. It has three role experiences (User, Admin, Super Admin) and a fully isolated **Guest/Demo mode**.

```
visitor-manage/
├── client/   React 19 · TypeScript · Vite · MUI 7 · Redux Toolkit · Framer Motion · R3F · PWA
├── server/   Node · Express 5 · TypeScript · Prisma · PostgreSQL · JWT
└── docs/     Deployment guide
```

---

## Quick start

### 1. Demo only (no backend)

```bash
cd client
npm install
npm run dev            # http://localhost:5173 → "Explore Demo"
```

Demo mode runs entirely in the browser on generated sample data (60+ visitors, 16 users, 4 organizations, 6 facilities). Nothing is sent to an API. All changes live in `sessionStorage` for the current tab and can be reset from the **Demo** menu in the lime banner.

There are two ways in from the login page:

* **Continue as guest** opens every screen from one menu. The workspace pages are shown as the sample Admin and the platform console as the sample Super Admin; the guest never has to switch.
* **Explore demo by role** shows exactly what one role sees (User, Admin or Super Admin).

The **Viewing as** menu in the banner switches between guest access and a single role without losing changes. The hosted GitHub Pages site has no API, so it is built guest-only: account sign-in is hidden there (see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md#github-pages-demo-site)).

### 2. Full stack

```bash
docker compose up -d                       # PostgreSQL on :5432 (or use your own)
cd server
cp .env.example .env                       # set secrets — see below
npm install
npx prisma migrate deploy                  # create tables
npm run db:seed                            # permissions, roles, plans, sample tenant
npm run dev                                # API on http://localhost:4000

cd ../client && npm install && npm run dev # web on http://localhost:5173 (proxies /api)
```

Generate secrets with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

#### Development sign-ins (seeded)

Password for all seeded accounts: the value of `SEED_PASSWORD` in `server/.env` (default `GateFlow@2026`).

| Role        | Email                         |
|-------------|-------------------------------|
| Super Admin | superadmin@gateflow.example   |
| Admin       | admin@northwind.example       |
| User (host) | user@northwind.example        |
| Reception   | reception@northwind.example   |

> These credentials exist only in development seed data. The seed script refuses to run when `NODE_ENV=production`.

---

## Feature map

| Area | Where |
|---|---|
| Animated visitor pass (receipt-printing reveal, state-aware ticket, QR scan line, download PNG / print-only / Web Share) | `client/src/features/visitor-pass/` |
| Guided 5-step and quick registration, returning-visitor lookup, drafts, consent | `client/src/features/visitors/RegisterVisitorPage.tsx` |
| Camera capture (face guide, front/back switch), upload, crop, all camera error states | `client/src/components/visitor/PhotoCapture.tsx` |
| Invitations via email / SMS / WhatsApp deep links or copy-link | `client/src/features/invitations/` |
| **Walk-in self-registration**: lobby QR poster or kiosk tablet → `/visit/{ORG}/{FACILITY}`. No account needed, always requires host approval. | `client/src/features/self-service/`, `server/src/modules/public/` |
| Approval queue with request-info, escalation highlighting, decision history | `client/src/features/approvals/` |
| Reception desk: search, QR scanning (BarcodeDetector → jsQR fallback), check-in/out, incidents, force check-out | `client/src/features/checkin/` |
| Visitor tables: search, column filters, sort, pagination, column visibility, bulk actions, CSV/Excel/PDF | `client/src/components/tables/DataTable.tsx` |
| Reports (14 report types) and analytics | `client/src/features/reports/` |
| Super Admin: organizations, facilities, global users, roles & permission matrix, subscriptions, analytics, audit, system health, platform settings | `client/src/features/super-admin/`, `organizations/`, `facilities/` |
| Notifications (bell, panel, page, preferences) | `client/src/components/layout/NotificationPanel.tsx` |
| PWA: manifest, service worker, offline page, install banner, update prompt | `client/vite.config.ts`, `client/src/app/pwa.ts` |

### Visitor pass states

| State | Header | QR |
|---|---|---|
| Approved / Ready for check-in | Forest green, lime pill | Live |
| Checked in | Deep green, "On site" | Live |
| Pending approval | Graphite, amber pill — **Provisional Invitation** | Blurred and locked |
| Checked out | Dark green-grey, "USED" stamp | Faded |
| Rejected | Muted red, "VOID" stamp | Hidden |
| Expired / Cancelled | Neutral grey, stamp | Hidden |

A pass is never shown as valid for entry before approval (`isEntryValid` in `features/visits/domain.ts`).

### How a visitor gets registered

| Situation | Who registers | Approval |
|---|---|---|
| Host expects a guest | Host uses **Invite visitor** and the guest receives a QR pass in advance | Pre-approved when the host invites, per policy |
| Walk-in, staff available | Reception uses **Register visitor** (quick mode) at the desk | Per organization approval policy |
| **Walk-in stranger, self-service** | The visitor scans the **lobby QR poster** (or uses the kiosk tablet), enters their details, finds their host by name, takes a selfie and accepts the privacy notice | **Always** requires host approval. The visitor gets a provisional pass that activates on their phone once approved. |

**Entrance kiosk (replaces the paper visitor book):** a locked-down tablet at the entrance with three options: *I'm a new visitor*, *I have an invitation or pass* (self check-in) and *I'm leaving* (self sign-out). An optional **visitor-book mode** admits walk-ins immediately. Setup steps: [docs/KIOSK-SETUP.md](docs/KIOSK-SETUP.md).

Admins enable self-registration and print the poster under **Settings → Self-registration**, or from the **Reception Desk → Self-registration QR** button. Safeguards:
* The public form only offers a rate-limited host *search* (2+ letters, at most 5 results, names and departments only). The staff directory is never listed.
* Submissions are rate-limited per device.
* A repeat submission from the same phone on the same day returns the existing pass instead of creating a duplicate.
* Kiosk mode clears an abandoned form after 2 minutes and resets after each visitor.
* "I don't know who I'm meeting" routes the visit to the department head or facility admin.

---

## Architecture

### Client

* **One action layer, two backends.** Every mutation goes through `client/src/services/actions.ts`. In demo mode it updates the isolated session store, writing audit entries and notifications locally. In live mode it calls the REST API and only updates the store with what the server returns. `http.ts` refuses network calls while demo mode is active.
* **State.** Redux Toolkit: `workspace` (entities), `session` (user, in-memory access token), `ui`. Selectors in `app/store/selectors.ts` apply the same tenant and role scoping as the server.
* **Permissions.** Roles are data (`RoleDefinition`). Navigation, route guards (`RequirePermission`) and buttons all check `useCan('module:action')`.
* **Design system.** Tokens in `theme/tokens.ts` (palette, radii, spacing, motion, status colors, chart palette); MUI theme in `theme/theme.ts`; shared components in `components/`.
* **Performance.** Every page is lazy-loaded; charts, jsPDF, html-to-image and jsQR load on demand. three.js loads only on the login brand panel on wide, WebGL-capable screens with motion allowed, falling back to a static SVG.

### Server

* `src/modules/*` — one router per domain: auth, users, visitors, visits, approvals, checkin/checkout/incidents, passes (public), reports, organizations, facilities/departments, settings/platform/roles/subscriptions, notifications, audit-logs, bootstrap, health.
* **Tenant isolation.** `middleware/tenant.ts` — every tenant-owned query is built from `tenantWhere(req)`; records loaded by id pass through `assertTenant`, which returns 404 for other tenants' data.
* **Auth.** 15-minute access JWT held in memory by the client; rotating refresh token in an `httpOnly`, `SameSite=Strict` cookie scoped to `/api/auth`. A reused refresh token revokes the whole token family. Lockout after N failed attempts, timing-equalized login, no user enumeration on password reset.
* **RBAC.** `requirePermission('visitors:create')`, with role → permission mappings in the database (cached for 30 seconds).
* **Race-safe desk operations.** Status transitions use a conditional `UPDATE … WHERE status IN (…)`, so two receptionists cannot both check in the same visitor.
* **Privacy.**
  * Only the last 4 characters of an ID number are accepted.
  * Photos are stored by key and served only through short-lived HMAC-signed URLs.
  * QR codes carry an opaque ~110-bit token, never personal data.
  * The public pass endpoint omits contact details.
  * A retention job purges visitor data after the organization's retention window.
  * Visitor delete supports erasure requests.
* **Background jobs** (`src/jobs/scheduler.ts`): expire stale visits, end-of-day auto check-out, retention purge. Their real status is reported by `/api/health/details`.

### Database

`server/prisma/schema.prisma` covers Organization, Facility, Department, User, Role, Permission, UserRole, RolePermission, Visitor, Visit, VisitEvent, VisitorInvitation, Approval, VisitorPass, VisitorDocument, VisitorIncident, Notification, AuditLog, SubscriptionPlan, Subscription, SystemSetting, OrganizationSetting, FacilitySetting, RefreshToken and PasswordResetToken.

---

## Testing

```bash
cd server && npm test                       # API security, signed URLs, upload sniffing, approval policy
cd client && npm test                       # domain rules, demo isolation, role scoping, full visit workflow, exports
cd client && npm run e2e                    # Playwright: registration → pass, approval, desk check-out, role guard, demo reset
PW_CHANNEL=msedge npm run e2e               # use an installed Edge/Chrome instead of downloading Chromium
```

---

## Integration status

Built to be integration-ready. These parts need credentials or providers before production use:

| Integration | Status |
|---|---|
| Email | Provider interface plus a console provider for development (`server/src/services/notifications.ts`). Add SMTP/SES/SendGrid. |
| SMS / WhatsApp (server-side) | Interface only. In the UI, invitations open the device's SMS / WhatsApp / mail app with the message pre-filled. |
| S3 / Cloudinary storage | Driver interface; `local` is implemented (`server/src/services/storage.ts`). |
| Billing | Plans, limits and plan changes work; payment-provider calls are a placeholder (`subscriptions` routes). |
| SSO (Google / Microsoft), MFA | Settings and UI hooks exist, marked "soon"; no OAuth/OTP flow yet. |
| Push notifications | In-app notifications only; Web Push is not implemented. |
| Offline write queue | Not implemented by design — check-in and check-out require server confirmation and are blocked while offline. |

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for production deployment.
