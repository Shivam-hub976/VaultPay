# VaultPay Financial Core — Nexus Corporate Services

Enterprise-grade B2B invoicing, Stripe settlement, and automated PDF receipt platform engineered with a Zero-Trust Node.js/Express API, MongoDB Atlas, and a React + Tailwind CSS v4 corporate portal.

---

## Live Deployment

- **Client & CFO Web Portal (Vercel):** `https://vault-pay-puce.vercel.app`
- **REST & Webhook API Status (Render):** `https://vaultpay-api-e07g.onrender.com`
- **Live Health Diagnostics:** `https://vaultpay-api-e07g.onrender.com/api/health`

---

## Core Architecture & Security Highlights

- **Zero-Trust RBAC & IDOR Defense:** Every protected route enforces JWT verification (`verifyJWT`), strict role gating (`authorizeRoles` for CFO Admin vs. Client), and object-level ownership validation so clients can never access or settle another organization's invoices. Verified by an automated 11-check security suite (`npm run audit:security`).
- **Server-Authoritative Stripe Checkout:** Line-item pricing and invoice totals are computed strictly from MongoDB integer cents—client-supplied prices are ignored. Paid invoices lock automatically against duplicate payments (`409 Conflict`).
- **Cryptographic Webhook Settlement:** `POST /api/webhooks/stripe` parses raw byte buffers (`express.raw`) prior to JSON middleware, validates HMAC-SHA256 signatures via `stripe.webhooks.constructEvent`, cross-checks paid amounts against stored cents, and runs atomic MongoDB updates (`status: { $ne: 'Paid' }`) for strict idempotency. Verified by a 6-check webhook audit (`npm run audit:webhook`).
- **Automated 4-Stage Settlement Pipeline:**
  1. **Verify Event:** Cryptographic Stripe signature and payload validation (`checkout.session.completed`).
  2. **Atomic Ledger Update:** Transitions invoice state to `Paid`, records payment intent reference and settlement timestamp.
  3. **In-Memory PDF Generation:** Builds a single-page branded Nexus Corporate Services receipt via `pdfkit` (vector logo, itemized breakdown, angled `PAID` stamp, audit footer) purely in RAM with zero disk writes.
  4. **Dual-Transport Email Dispatch:** Automatically dispatches the confirmation email with the attached PDF receipt via **Brevo HTTPS API (`443`)** in cloud production (bypassing Render Free Tier SMTP port blocks) and **Nodemailer SMTPS (`465`)** in local development.
- **Production Resilience & Performance:** Configured with Express `trust proxy`, `helmet` security headers, `express-rate-limit`, IPv4-enforced MongoDB connection tuning (`family: 4`), `React.lazy` route-level code splitting, a global `ErrorBoundary`, `AbortController` 15-second API timeouts, Vercel SPA rewrites, and a branded API status landing page at `GET /`.

---

## Tech Stack

| Layer                    | Technologies                                                                                  |
| :----------------------- | :-------------------------------------------------------------------------------------------- |
| **Backend API**          | Node.js (ESM), Express.js, MongoDB Atlas, Mongoose, Helmet, Express Rate Limit, bcryptjs, JWT |
| **Payments & Documents** | Stripe Node SDK, Stripe Webhooks (HMAC-SHA256), PDFKit                                        |
| **Email Infrastructure** | Brevo Transactional HTTPS API (`v3/smtp/email`), Nodemailer (Gmail SMTPS fallback)            |
| **Frontend Portal**      | React 19, Vite, Tailwind CSS v4 (`@tailwindcss/vite`), React Router, Lucide React             |
| **Cloud & Hosting**      | Render (Backend API & Webhook Receiver), Vercel (Frontend SPA)                                |

---

## Monorepo Structure

```text
vaultpay-financial-core/
├── client/                         # React + Vite + Tailwind v4 corporate portal (Vercel)
│   ├── public/
│   │   └── robots.txt              # SEO & authenticated route crawl rules
│   ├── src/
│   │   ├── components/             # ErrorBoundary, ProtectedRoute, UI modules
│   │   ├── context/                # AuthContext (JWT session & role state)
│   │   ├── pages/                  # Lazy-loaded Login, Admin, Client, PaymentStatus views
│   │   └── services/               # AbortController timeout-resilient API client
│   └── vercel.json                 # SPA history fallback rewrites & security headers
└── server/                         # Express + MongoDB + Stripe + PDF + Email API (Render)
    ├── src/
    │   ├── config/                 # MongoDB Atlas connection config (IPv4 + fast fail)
    │   ├── controllers/            # Auth, Admin, Client, Checkout, Webhook, Root status
    │   ├── middleware/             # JWT auth, RBAC guards, rate limiting, error handling
    │   ├── models/                 # User & Invoice Mongoose schemas
    │   ├── routes/                 # Modular REST & raw-body webhook routes
    │   └── services/               # pdfService (PDFKit) & emailService (Brevo + Nodemailer)
    └── scripts/                    # Admin seeder, security audit, webhook audit, email test
```

---

## Environment Variables

### Backend (`server/.env`)

| Variable                                              | Required | Description                                                                     |
| :---------------------------------------------------- | :------: | :------------------------------------------------------------------------------ |
| `NODE_ENV`                                            |   Yes    | `development` locally or `production` on Render                                 |
| `CLIENT_URL`                                          |   Yes    | Allowed CORS origin(s) and Stripe redirect base URL (comma-separated supported) |
| `MONGO_URI`                                           |   Yes    | MongoDB Atlas connection string                                                 |
| `JWT_SECRET`                                          |   Yes    | Cryptographic secret key for signing JWTs                                       |
| `JWT_EXPIRES_IN`                                      |   Yes    | Token lifetime (e.g., `1d`)                                                     |
| `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD`       |   Yes    | Initial CFO Admin credentials for `npm run seed:admin`                          |
| `STRIPE_SECRET_KEY`                                   |   Yes    | Stripe Sandbox Secret Key (`sk_test_...`)                                       |
| `STRIPE_WEBHOOK_SECRET`                               |   Yes    | Stripe Webhook Signing Secret (`whsec_...`) matching active Sandbox             |
| `BREVO_API_KEY`                                       |   Prod   | Restricted Brevo Transactional Email API key (`xkeysib-...`) for HTTPS dispatch |
| `BREVO_SENDER_EMAIL`                                  |   Prod   | Verified sender address in Brevo                                                |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` |  Local   | Gmail SMTPS fallback credentials (`smtp.gmail.com`, port `465`)                 |
| `EMAIL_FROM`                                          | Optional | Display name and sender header for local SMTP                                   |

### Frontend (`client/.env`)

| Variable       | Required | Description                                                                                              |
| :------------- | :------: | :------------------------------------------------------------------------------------------------------- |
| `VITE_API_URL` |   Yes    | Backend API base URL (e.g., `http://localhost:5000/api` or `https://vaultpay-api-e07g.onrender.com/api`) |

---

## Local Development Setup

### 1. Backend API (`/server`)

```bash
cd server
npm install
cp .env.example .env       # Configure MongoDB, JWT, Stripe, and Email credentials
npm run seed:admin         # Provision initial CFO Admin account
npm run dev                # Start Express API on http://localhost:5000
```

In a second terminal (for local Stripe webhook forwarding):

```bash
cd server
npm run stripe:login
npm run stripe:listen      # Copy printed whsec_... into server/.env as STRIPE_WEBHOOK_SECRET
```

### 2. Frontend Portal (`/client`)

```bash
cd client
npm install
cp .env.example .env       # Set VITE_API_URL=http://localhost:5000/api
npm run dev                # Start Vite portal on http://localhost:5173
```

---

## Automated Verification & Audit Suites

Run from inside the `/server` directory:

| Command                  | Verification Scope                                                                                                                      |
| :----------------------- | :-------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run audit:security` | 11/11 checks covering unauthenticated blocks, RBAC escalation prevention, cross-client IDOR blocks, and admin controls                  |
| `npm run audit:webhook`  | 6/6 checks covering missing/forged HMAC rejection, amount tampering blocks, state transitions, idempotent retries, and re-payment locks |
| `npm run test:email`     | Standalone in-memory PDFKit buffer validation and live receipt email delivery check                                                     |

---

## API Surface Summary

- `GET /` — Branded HTML corporate API status card (returns structured JSON for API clients)
- `GET /api/health` — Live service health and environment diagnostics
- `POST /api/auth/login` — Credential verification and role-scoped JWT issuance
- `GET /api/admin/invoices` & `POST /api/admin/invoices` — CFO Admin accounts receivable command & invoice issuance
- `GET /api/invoices` — Client-scoped invoice ledger with IDOR enforcement
- `POST /api/invoices/:id/checkout` — Server-authoritative Stripe Checkout session creation
- `GET /api/invoices/:id/receipt` — Authorized on-demand single-page PDF receipt download
- `POST /api/webhooks/stripe` — Raw-body HMAC-verified settlement receiver & automated receipt trigger
