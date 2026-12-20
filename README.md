# TempoLink

**Smart Transport Brokerage & Parcel Management Platform** — a full-stack MERN application that digitises a transport brokerage: take parcel requests, match and assign tempos/trucks, track deliveries, record money in and out, and see the margin on every trip.

> Customer pays ₹3,800 → tempo owner receives ₹3,000 → business profit ₹800.
> TempoLink records both agreed prices, tracks what has actually been received and paid, and reports expected vs realised profit.

---

## Contents

1. [Features](#features)
2. [Tech stack](#tech-stack)
3. [Project structure](#project-structure)
4. [Quick start (7 steps)](#quick-start)
5. [Environment variables & where to get them](#environment-variables)
6. [Scripts](#scripts)
7. [Business rules](#business-rules)
8. [REST API reference](#rest-api-reference)
9. [Testing](#testing)
10. [Deployment](#deployment)
11. [Security](#security)
12. [Assumptions & design decisions](#assumptions--design-decisions)
13. [Troubleshooting](#troubleshooting)
14. [Code0 & screenshots](#code0--screenshots)

---

## Features

| Module | What it does |
| --- | --- |
| **Authentication** | Admin login with JWT, bcrypt password hashing, protected routes, logout, change password (old tokens are invalidated), secure seed script — no hardcoded credentials. |
| **Dashboard** | Total / pending / active / delivered bookings, customers, vehicles, revenue, transport expenses, expected profit, realised profit, receivables & payables, 12-month revenue and profit charts, recent bookings, recent activity — all from live MongoDB data. |
| **Customers** | Individual and business customers (GSTIN), search, filters, booking history, lifetime value and outstanding balance. Safe delete: customers with history are deactivated, never removed. |
| **Vehicle owners** | Contact details, UPI ID, preferred routes, active/inactive, vehicles, trip history and payment history with outstanding payable. |
| **Vehicles** | Multiple vehicles per owner, Indian registration validation (`MH12AB1234`, BH-series), type, capacity, current location, preferred routes, live availability, assignment history. |
| **Parcel bookings** | Unique monthly booking IDs (`TL2612-00042`), pickup/destination with contacts, parcel description/count/weight, vehicle requirements, dates, customer price, owner price, expected profit. Lifecycle **Pending → Assigned → Picked Up → In Transit → Delivered**, plus validated cancellation. |
| **Smart vehicle matching** | Transparent rule-based scoring (no fake AI): availability, type, capacity, current location vs pickup, vehicle and owner preferred routes, capacity fit. Shows reasons and why vehicles were excluded. |
| **Assignment** | Assign vehicle + owner + agreed cost; vehicle claimed atomically (no double booking); re-assignment with mandatory reason; full assignment history. |
| **Payments** | Customer receipts and owner payouts, cash / UPI / bank transfer, partial payments, refunds, overpayment protection, void with reason (audit trail), receivables and payables views. |
| **Public tracking** | `/track` page for customers — shows progress only, never names, phone numbers, addresses or money. |
| **Delivery confirmation** | Recipient name, date/time, notes and optional photo uploaded to Cloudinary (works without Cloudinary too). |
| **Reports** | Daily and monthly revenue, expenses, expected and realised profit, booking statistics, pending payments, charts, and CSV export (summary, bookings, payments, receivables, payables). |

UI: responsive sidebar layout, mobile drawer, dashboard cards, sortable/filterable tables, reusable forms, modals, confirmation dialogs, toasts, skeleton loading states, empty and error states.

## Tech stack

**Frontend** React 18 · Vite 6 · JavaScript (ES2023) · Tailwind CSS 3 · React Router 7 · Axios · Recharts · Lucide React · React Hot Toast
**Backend** Node.js 20+ · Express 4 · MongoDB · Mongoose 9 · JWT · bcryptjs · dotenv · cors · Zod 4 · Helmet · express-rate-limit
**Uploads** Cloudinary + Multer (memory storage, streamed — nothing written to disk)
**Testing** Jest · Supertest (+ `mongodb-memory-server-core` to run integration tests against a real, throw-away MongoDB)
**Tooling** Nodemon · ESLint 9 · concurrently (npm workspaces monorepo)

> Two small additions beyond the requested list, both dev-only: `concurrently` (runs client + server with one command, as requested) and `mongodb-memory-server-core` (gives Jest a real MongoDB without touching yours).

## Project structure

```
tempolink/                    ← open THIS folder in VS Code
├── package.json              ← root scripts (dev, build, test, seed…) + npm workspaces
├── .env.example              ← copy to .env (single env file for everything)
├── render.yaml               ← one-click Render deployment (API + built client)
├── docs/
│   ├── CODE0_USAGE.md        ← template to log your real Code0 activities
│   └── SCREENSHOTS.md        ← which screenshots to take and how
├── server/                   ← Express API
│   ├── src/
│   │   ├── app.js            ← express app (exported for tests)
│   │   ├── server.js         ← connects MongoDB and starts listening
│   │   ├── config/           ← env loader (reads root .env), db, cloudinary
│   │   ├── models/           ← User, Customer, VehicleOwner, Vehicle, Booking,
│   │   │                       Assignment, Payment, DeliveryProof, Counter, ActivityLog
│   │   ├── controllers/      ← thin HTTP handlers
│   │   ├── services/         ← business logic (booking lifecycle, matching,
│   │   │                       payments, stats, reports, activity)
│   │   ├── validators/       ← Zod schemas
│   │   ├── middleware/       ← auth, validate, errors, upload, rate limits
│   │   ├── routes/           ← REST routes
│   │   └── utils/            ← money (paise maths), pagination, CSV, dates (IST)
│   ├── scripts/seed.js       ← admin seed + optional demo data
│   └── tests/                ← unit, HTTP and integration tests
└── client/                   ← React app
    ├── vite.config.js        ← reads root .env, exposes only VITE_* vars
    ├── vercel.json           ← SPA rewrites for Vercel
    └── src/
        ├── api/              ← axios client + typed service calls
        ├── context/          ← AuthContext
        ├── hooks/            ← useApi, useDebounce
        ├── components/       ← layout, UI kit, shared (AsyncSelect, PaymentModal…)
        ├── pages/            ← dashboard, customers, owners, vehicles, bookings,
        │                       payments, reports, track, settings, login
        └── utils/            ← formatting (₹, dates, statuses)
```

## Quick start

**Prerequisites:** Node.js **20 or newer** (`node -v`), npm 10+, and a MongoDB connection string (free MongoDB Atlas — see below — or a local MongoDB).

```bash
# 1. Open the folder
cd tempolink          # then: code .

# 2. Install everything (root + server + client) in one go
npm install

# 3. Create your env file and fill in MONGODB_URI and JWT_SECRET (Cloudinary optional)
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env

# 4. Create the admin account
npm run seed                  # or: npm run seed:demo  (admin + realistic demo data)

# 5. Start backend + frontend together
npm run dev

# 6. Open the app
#    http://localhost:5173        (API runs on http://localhost:5000/api)

# 7. Log in with ADMIN_EMAIL and the password from .env
#    (or the generated password printed by the seed script)
```

Generate a strong `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## Environment variables

There is **one** env file: `tempolink/.env` (git-ignored). The backend loads it directly; Vite is configured with `envDir: '..'` and only ever exposes variables that start with `VITE_`. Server secrets never reach the browser bundle (verified by building with dummy secrets and searching the output).

| Variable | Required | Used by | What to put |
| --- | --- | --- | --- |
| `MONGODB_URI` | ✅ | server | Atlas connection string (below) or `mongodb://127.0.0.1:27017/tempolink` |
| `JWT_SECRET` | ✅ | server | Long random string (≥ 32 chars in production) |
| `JWT_EXPIRES_IN` | | server | Token lifetime, default `7d` |
| `PORT` | | server | API port, default `5000` |
| `NODE_ENV` | | server | `development` / `production` |
| `CLIENT_URL` | | server | Allowed browser origin(s) for CORS, comma separated. Default `http://localhost:5173` |
| `CLOUDINARY_CLOUD_NAME` | optional | server | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | optional | server | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | optional | server | Cloudinary API secret |
| `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` | seed only | seed script | Initial admin. Leave `ADMIN_PASSWORD` blank to have a strong one generated and printed once |
| `VITE_API_URL` | | client (public) | API base URL, default `http://localhost:5000/api`. Never put secrets in `VITE_*` |

If Cloudinary is not configured, everything works; delivery photos are simply disabled and the UI says so.

### MongoDB Atlas (required for a cloud database)

1. Sign up: <https://www.mongodb.com/cloud/atlas/register>
2. Create a free **M0** cluster.
3. **Database Access** → *Add New Database User* → username + password (avoid `@ : / ?` in the password, or URL-encode them).
4. **Network Access** → *Add IP Address* → *Add Current IP Address* (for Render/Vercel hosting, add `0.0.0.0/0`).
5. **Database** → *Connect* → *Drivers* → copy the string. Docs: <https://www.mongodb.com/docs/atlas/connect-to-database-deployment/>
6. Paste into `.env`, replace `<password>` and add the database name `tempolink` before the `?`:

```env
MONGODB_URI=mongodb+srv://tempolink_user:YourPassword@cluster0.abcde.mongodb.net/tempolink?retryWrites=true&w=majority
```

### Cloudinary (optional — delivery proof photos)

1. Sign up: <https://cloudinary.com/users/register_free>
2. Open the dashboard: <https://console.cloudinary.com/> → **Settings → API Keys** (or the *Product Environment Credentials* card on the home page).
3. Copy **Cloud name**, **API Key** and **API Secret** into `.env`:

```env
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=123456789012345
CLOUDINARY_API_SECRET=your_api_secret
```

Restart `npm run dev` after editing `.env` (nodemon also restarts automatically when `.env` changes).

## Scripts

Run from the **root** folder:

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts API (nodemon, port 5000) and React (Vite, port 5173) together |
| `npm run server` | API only |
| `npm run client` | Frontend only |
| `npm run seed` | Creates the admin from `.env` (idempotent; `npm run seed -- --reset-password` resets it) |
| `npm run seed:demo` | Admin + demo customers, owners, vehicles and ~24 bookings across 6 months (only into an empty database) |
| `npm run build` | Production build of the React app → `client/dist` |
| `npm start` | Starts the API in production mode (also serves `client/dist` when `NODE_ENV=production`) |
| `npm test` | Jest + Supertest (unit, HTTP and integration tests) |
| `npm run lint` | ESLint for server and client |

## Business rules

**Booking lifecycle**

```
pending ──assign──▶ assigned ──▶ picked_up ──▶ in_transit ──▶ delivered
   │                  │  ▲ re-assign (reason required)   └──────────▲ (short trips may skip in_transit)
   └──cancel──────────┴──cancel  (only before pickup)
```

* Assign, deliver and cancel have dedicated endpoints; skipping steps is rejected.
* Cancelling releases the vehicle and closes the assignment. After pickup a booking can no longer be cancelled.
* Bookings in progress or closed only allow editing notes and the expected delivery date.

**Money** (stored in rupees, calculated in integer paise to avoid floating-point errors)

| Figure | Definition |
| --- | --- |
| Expected profit | `customer agreed price − owner agreed price` (shown once the owner price is known) |
| Revenue | Customer agreed price of **non-cancelled** bookings |
| Transport expenses | Owner agreed price of non-cancelled bookings |
| Received / Paid out | Net cash from customers / to owners (refunds subtracted, voided payments ignored) |
| Realised profit | Received − paid out, for non-cancelled bookings |
| Receivable / Payable | Agreed price − settled amount, per booking |

* Overpayments are rejected; refunds cannot exceed what was paid; cancelled bookings accept refunds only.
* Payments are never deleted — mistakes are **voided** with a reason and stay visible for audit.
* If a vehicle is re-assigned after an advance was paid to the first owner, that advance still counts as money paid out (realised profit), while the new owner's payable is calculated from payments made to them.
* Reports, dates and booking IDs use the business timezone **Asia/Kolkata**.

**Smart matching** — hard filters: vehicle available, owner active, capacity ≥ max(weight, minimum capacity), required type (if any). Score out of 100: at pickup city +35, vehicle runs the route +30 (one end +10), owner prefers the route +15 (one end +5), capacity fit up to +20. Routes match in both directions and city names are compared case/punctuation-insensitively.

## REST API reference

Base URL `http://localhost:5000/api`. All responses: `{ success, data?, message?, errors? }`. Everything except *Public* needs `Authorization: Bearer <token>`. List endpoints accept `page`, `limit` (max 100), `search` and filters, and return `{ items, pagination: { page, limit, total, pages } }`.

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/health` | Public. Health check |
| GET | `/config` | Public. `{ uploadsEnabled }` |
| GET | `/track/:bookingId` | Public. Shipment progress (no private or financial data). Rate limited |
| POST | `/auth/login` | `{ email, password }` → `{ token, user }`. Rate limited (10 failures / 15 min) |
| GET | `/auth/me` | Current user |
| POST | `/auth/logout` | Stateless logout |
| PUT | `/auth/password` | `{ currentPassword, newPassword }` → new token |
| GET | `/dashboard` | Counts, financials, 12-month series, recent bookings & activity |
| GET | `/reports/summary` | `groupBy=day\|month&from&to` |
| GET | `/reports/export` | `type=summary\|bookings\|payments\|receivables\|payables` → CSV |
| GET/POST | `/customers` | List (`type`, `status`) / create |
| GET/PUT/DELETE | `/customers/:id` | Detail with stats / update / safe delete |
| PATCH | `/customers/:id/status` | `{ isActive }` |
| GET | `/customers/:id/bookings` | Booking history |
| GET/POST | `/owners` | List / create |
| GET/PUT/DELETE | `/owners/:id` | Detail with vehicles & stats / update / safe delete |
| PATCH | `/owners/:id/status` | `{ isActive }` |
| GET | `/owners/:id/payments` · `/owners/:id/assignments` | Payment and trip history |
| GET/POST | `/vehicles` | List (`owner`, `vehicleType`, `availability`, `minCapacity`) / create |
| GET/PUT/DELETE | `/vehicles/:id` | Detail / update / safe delete |
| PATCH | `/vehicles/:id/availability` | `{ availability: available\|maintenance\|inactive }` |
| GET | `/vehicles/:id/history` | Assignment history |
| GET/POST | `/bookings` | List (`status` comma list, `customer`, `owner`, `vehicle`, `from`, `to`, `payment=receivable\|payable`, `sort`) / create |
| GET/PUT | `/bookings/:id` | Detail incl. assignments & payments / update |
| PATCH | `/bookings/:id/status` | `{ status: picked_up\|in_transit, note? }` |
| POST | `/bookings/:id/cancel` | `{ reason }` |
| GET | `/bookings/:id/matches` | Ranked vehicles (`all=true` includes ineligible with reasons) |
| POST | `/bookings/:id/assign` | `{ vehicleId, agreedCost, notes?, reason? }` (reason required to re-assign) |
| POST | `/bookings/:id/deliver` | JSON or multipart: `recipientName`, `deliveredAt?`, `notes?`, `photo?` (≤ 5 MB) |
| GET/POST | `/payments` | List (`direction`, `method`, `from`, `to`, `voided=true`) / create `{ booking, direction: received\|paid, kind?: payment\|refund, amount, method, reference?, paidAt? }` |
| GET | `/payments/outstanding` | `type=receivables\|payables` |
| POST | `/payments/:id/void` | `{ reason }` |

## Testing

```bash
npm test
```

* **Unit tests** — money maths, lifecycle rules, matching engine, payment validation, Zod validators, CSV safety, report periods.
* **HTTP tests** — auth guard, forged tokens, validation errors, CORS, security headers (no database needed).
* **Integration tests** (`server/tests/integration/flow.test.js`) — the full business flow against a real MongoDB: login, customers, owners, vehicles, booking creation, matching, assignment, double-booking protection, re-assignment, payments (partial, overpayment, void, refund), delivery (JSON and multipart), cancellation, safe deletes, dashboard numbers, reports, CSV export, public-tracking privacy and token invalidation.

Integration tests start an **in-memory MongoDB** automatically (first run downloads a ~70 MB binary and caches it). To use your own throw-away database instead, set `MONGODB_URI_TEST`. If neither is available the integration suite is reported as **skipped**, never as passed.

## Deployment

### Option A — single Render service (simplest)

`render.yaml` builds the React app and serves it from Express on one URL.

1. Push the project to GitHub (<https://github.com/>) — see *Git setup* below.
2. Render (<https://render.com/>) → **New → Blueprint** → pick the repo. Render reads `render.yaml`.
3. Fill in the prompted values: `MONGODB_URI`, `CLIENT_URL` (your Render URL, e.g. `https://tempolink.onrender.com`), optional Cloudinary keys. `JWT_SECRET` is generated automatically.
4. In Atlas **Network Access**, allow `0.0.0.0/0`.
5. After the first deploy, open the Render **Shell** and run `npm run seed` (set `ADMIN_EMAIL`/`ADMIN_PASSWORD` env vars first, or read the generated password from the output).

### Option B — API on Render, frontend on Vercel

* **Render** web service: root directory `server`, build `npm install`, start `npm start`, env vars as above, `CLIENT_URL=https://your-app.vercel.app`.
* **Vercel** (<https://vercel.com/>): import the repo, root directory `client`, framework *Vite*, env `VITE_API_URL=https://your-api.onrender.com/api`. `client/vercel.json` already contains the SPA rewrite so deep links like `/track/TL2612-00001` work.

### Git setup (also needed for Code0)

```bash
git init
git add .
git commit -m "Initial commit: TempoLink"
git branch -M main
git remote add origin https://github.com/<your-username>/tempolink.git
git push -u origin main
```

`.gitignore` already excludes `.env`, `node_modules` and build output.

## Security

* Passwords hashed with bcrypt (cost 12); password hash never serialised.
* JWT auth with expiry; tokens issued before a password change are rejected.
* Generic login error (no account enumeration) and login rate limiting; global API and tracking rate limits.
* Helmet security headers and a Content-Security-Policy; strict CORS allow-list.
* Zod validation on every write endpoint, whitelisted sort fields, escaped regex search (no ReDoS/NoSQL operator injection via search).
* Upload limits (images only, 5 MB, memory only).
* CSV export protected against spreadsheet formula injection.
* Public tracking exposes no customer identity, contacts, addresses or money.
* Secrets only in the root `.env`; only `VITE_API_URL` reaches the browser.
* The JWT is kept in `localStorage` for simplicity — appropriate for an internal admin tool; for multi-user public deployments consider httpOnly cookies.

## Assumptions & design decisions

* **Single admin role** (a `staff` role exists in the model for future use).
* **Owner price can be unknown** at booking time; it is set or confirmed during assignment. Expected profit appears once it is known.
* **Cancellation is allowed only before pickup.** Money already collected stays recorded; refunds are recorded explicitly.
* **No hard deletes of business history**: customers/owners/vehicles with history are deactivated; payments are voided.
* **Re-assignment is allowed only while `assigned`** (before pickup).
* **Booking IDs** are sequential per month (`TL` + `YYMM` + 5-digit counter) using an atomic counter.
* **MongoDB transactions are not required** (works on a free Atlas tier and a standalone local server); consistency is enforced with atomic conditional updates (e.g. vehicle claiming) and compensating steps.
* **Matching is rule-based** by design, explainable, and tunable in `server/src/services/matchingService.js`.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `Missing required environment variable(s)` | Create `tempolink/.env` from `.env.example` and fill `MONGODB_URI` and `JWT_SECRET`. |
| `querySrv ENOTFOUND` / `bad auth` | Check the Atlas host, username/password (URL-encode special characters) and that your IP is in Network Access. |
| `Cannot reach the server` in the UI | The API is not running or `VITE_API_URL` is wrong. Restart `npm run dev`. |
| CORS error in the browser | Add the frontend URL to `CLIENT_URL` (comma separated for several). |
| `Too many login attempts` | Wait 15 minutes (rate limit) or restart the API in development. |
| Forgot the admin password | `npm run seed -- --reset-password` (uses `ADMIN_PASSWORD`, or prints a new one). |
| Delivery photo not saved | Cloudinary keys missing or wrong; delivery is still recorded and the UI shows a warning. |

## Code0 & screenshots

* Code0 activity log template: [`docs/CODE0_USAGE.md`](docs/CODE0_USAGE.md) — fill it in with what you actually do in Code0.
* Screenshot checklist: [`docs/SCREENSHOTS.md`](docs/SCREENSHOTS.md).
