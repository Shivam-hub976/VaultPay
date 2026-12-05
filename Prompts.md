# VaultPay Financial Core — AI Engineering & Prompt Traceability Log

**Project:** VaultPay Financial Core (Nexus Corporate Services)  
**Deliverable:** Sprint 20 — Client Deliverable 3 (B2B Financial Portal, Stripe Settlement & Automated PDF Delivery)  
**Engineering Methodology:** Iterative, security-first development with automated verification gates at every milestone.

---

## Phase 1: Architecture, Zero-Trust Auth & Ledger Foundation

### Prompt Focus

- Design a decoupled monorepo (`client/` + `server/`) for a corporate B2B invoicing and payment settlement portal.
- Implement Zero-Trust authentication using `bcryptjs` and JWT, strict Role-Based Access Control (`admin` vs. `client`), and MongoDB Atlas Mongoose schemas storing monetary totals cleanly for financial accuracy.
- Configure local DNS resolution (`8.8.8.8`, `8.8.4.4`) to prevent local network blocking of MongoDB Atlas SRV lookups.

### Key Outputs & Verification

- Built Express application skeleton with `helmet`, CORS allowlisting, and rate limiting.
- Implemented `verifyJWT` and `authorizeRoles` middleware alongside strict IDOR ownership guards on all client invoice routes.
- Provisioned automated admin seeding (`npm run seed:admin`) and verified **11/11 passing checks** in `npm run audit:security`.

---

## Phase 2: Role-Based Portals & Stripe Checkout Integration

### Prompt Focus

- Build clean, corporate light-themed dashboards for CFO Admin (`/admin`) and Client Billing Portal (`/dashboard`) using React 19, Vite, and Tailwind CSS v4.
- Engineer real-time financial KPI cards (Total Billed, Collected Revenue, Balance Due) and an `AbortController`-backed API client with a 15-second timeout to prevent infinite UI loading states.
- Implement server-authoritative Stripe Checkout sessions where pricing is fetched strictly from MongoDB, paired with an HMAC-SHA256 verified raw-body webhook endpoint (`POST /api/webhooks/stripe`).

### Key Outputs & Verification

- Registered `express.raw({ type: 'application/json' })` strictly before `express.json()` so Stripe signature verification inspects exact raw payloads.
- Added atomic Mongoose conditional updates (`status: { $ne: 'Paid' }`) to guarantee webhook idempotency and `409 Conflict` duplicate-payment locks.
- Verified **6/6 passing checks** in `npm run audit:webhook` (forged signatures, amount tampering, duplicate retries, and state locking).

---

## Phase 3: In-Memory PDF Receipt Engine & Automated Email Pipeline

### Prompt Focus

- Build a branded, single-page corporate PDF receipt engine using `pdfkit` purely in memory (`Buffer`) with vector graphics, an itemized ledger table, an angled `PAID` stamp, and an invoice-scoped audit footer.
- Orchestrate a non-blocking 4-stage post-settlement pipeline (`1/4 Verified Event` -> `2/4 Database Updated` -> `3/4 PDF Receipt Generated` -> `4/4 Receipt Email Dispatched`) via Nodemailer SMTPS.
- Diagnose and resolve mid-session network and layout edge cases during end-to-end testing.

### Issues Diagnosed & Resolved

1. **MongoDB NAT64 IPv6 Socket Drop (`[64:ff9b::...]:27017`):**
   - _Root Cause:_ Mobile hotspot IPv6 NAT64 routing caused Atlas monitor sockets to drop mid-session, triggering the frontend 15-second timeout before Mongoose's 30-second server selection timeout elapsed.
   - _Resolution:_ Added `family: 4`, `serverSelectionTimeoutMS: 10000`, and `socketTimeoutMS: 45000` in `server/src/config/db.js` alongside confirming `0.0.0.0/0` Atlas Network Access.
2. **PDF Footer Horizontal Clipping & Corporate Copy Polish:**
   - _Root Cause:_ Extending the footer sentence with `lineBreak: false` inside a `512pt` width would clip text at both margins and dilute B2B tone.
   - _Resolution:_ Refactored the Section 5 footer in `server/src/services/pdfService.js` into three balanced, centered lines clarifying that the receipt applies solely to the settled invoice while remaining strictly on Page 1.
3. **Idle Stripe CLI WebSocket Reset:**
   - _Diagnosis:_ Confirmed `websocket.Client.writePump ... wsasend` occurred 11 minutes _after_ a successful `[200]` webhook delivery due to idle NAT64 socket reset on the host network, requiring no backend code changes.

---

## Phase 4: Production Hardening & Lighthouse Optimization

### Prompt Focus

- Prepare both frontend and backend for production hosting on Render and Vercel with zero routing faults, strong security headers, and high Lighthouse scores.

### Key Outputs & Verification

- Enabled `app.set('trust proxy', 1)` in `server/src/app.js` for accurate client IP tracking behind Render's reverse proxy with `express-rate-limit`.
- Added `client/vercel.json` for SPA history rewrites (preventing `404` on `/admin` or `/payment/success` refreshes) and HTTP security headers (`nosniff`, `DENY`, `strict-origin-when-cross-origin`).
- Added `client/public/robots.txt`, a production `ErrorBoundary`, dynamic route-synced document titles, and `React.lazy` + `Suspense` route-level code splitting.
- Verified clean production bundling via `npm run build` and `npm run preview`.

---

## Phase 5: Cloud Deployment, Live Webhook & Cloud Email Engineering

### Prompt Focus

- Deploy backend API to Render (`https://vaultpay-api-e07g.onrender.com`) and frontend portal to Vercel, replace local Stripe CLI tunneling with a live HTTPS Stripe Webhook destination, and verify end-to-end production settlements.

### Production Issues Diagnosed & Resolved

1. **Endpoint URL Prefix Duplication:**
   - _Fix:_ Stripped duplicate `https://` prefix when registering `https://vaultpay-api-e07g.onrender.com/api/webhooks/stripe` in Stripe Workbench.
2. **Stripe Sandbox Key Isolation (`Total 0` Event Deliveries):**
   - _Root Cause:_ `STRIPE_SECRET_KEY` in Render belonged to a different Stripe Test/Sandbox profile than the active `New business` Sandbox hosting the `vaultpay` webhook destination, leaving the Sandbox `Events` tab empty and stalling the frontend on `Payment Processing`.
   - _Resolution:_ Synchronized both `STRIPE_SECRET_KEY` (`sk_test_...`) and `STRIPE_WEBHOOK_SECRET` (`whsec_...`) from the same Stripe Sandbox into Render Environment Variables. Live webhook settlement confirmed immediately.
3. **Render Free Tier Outbound SMTP Port Block:**
   - _Root Cause:_ Render blocks outbound SMTP ports (`25`, `465`, `587`) on Free Web Services, preventing Nodemailer from reaching Gmail SMTP in production even though portal PDF downloads worked.
   - _Resolution:_ Upgraded `server/src/services/emailService.js` to support **Brevo Transactional Email HTTPS API (`POST https://api.brevo.com/v3/smtp/email` over port `443`)** with base64 PDF attachments and `AbortController` timeouts when `BREVO_API_KEY` is present, using a least-privilege Restricted API key (Transactional Email only, IP blocking disabled for Render's dynamic IPs) while preserving Nodemailer SMTPS for local development.
4. **Modular API Landing Page (`GET /`):**
   - _Goal:_ Ensure recruiters or reviewers visiting the bare Render API URL see a polished corporate status view rather than a `404` error, without bloating `app.js`.
   - _Resolution:_ Created `server/src/controllers/rootController.js` (`getApiStatusPage`) serving a zero-JS, Helmet-CSP-safe branded HTML status dashboard for browsers (with a direct portal link and `/api/health` shortcut) and structured JSON for API clients.
