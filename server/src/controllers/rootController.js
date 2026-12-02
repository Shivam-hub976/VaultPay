const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const getApiStatusPage = (req, res) => {
  const primaryPortalUrl = (process.env.CLIENT_URL || '').split(',')[0].trim();
  const safePortalUrl = /^https?:\/\//i.test(primaryPortalUrl)
    ? escapeHtml(primaryPortalUrl)
    : null;
  const environment = escapeHtml(process.env.NODE_ENV || 'development');
  const uptimeSeconds = Math.floor(process.uptime());

  // Return clean JSON for API clients (Thunder Client, Postman, curl)
  if (!req.accepts('html')) {
    return res.status(200).json({
      success: true,
      service: 'VaultPay Financial Core API',
      organization: 'Nexus Corporate Services',
      status: 'operational',
      environment: process.env.NODE_ENV || 'development',
      uptimeSeconds,
      endpoints: {
        health: '/api/health',
        portal: /^https?:\/\//i.test(primaryPortalUrl) ? primaryPortalUrl : null,
      },
    });
  }

  return res.status(200).type('html').send(`<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>VaultPay Financial Core API | Nexus Corporate Services</title>
    <link
      rel="icon"
      type="image/svg+xml"
      href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%230f172a'/%3E%3Cpath d='M9 22V10h2.8l6.4 8.2V10H21v12h-2.8l-6.4-8.2V22H9z' fill='%23ffffff'/%3E%3Ccircle cx='22.5' cy='21.5' r='2' fill='%2338bdf8'/%3E%3C/svg%3E"
    />
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body {
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px 16px;
        background: #f8fafc;
        color: #0f172a;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        -webkit-font-smoothing: antialiased;
      }
      .card {
        width: 100%;
        max-width: 640px;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 16px;
        overflow: hidden;
        box-shadow: 0 1px 3px rgba(15, 23, 42, 0.06);
      }
      .header {
        background: #0f172a;
        color: #ffffff;
        padding: 24px 28px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        flex-wrap: wrap;
      }
      .brand {
        display: flex;
        align-items: center;
        gap: 14px;
      }
      .brand-kicker {
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: #38bdf8;
      }
      .brand-title {
        font-size: 19px;
        font-weight: 700;
        margin-top: 2px;
      }
      .badge {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 6px 12px;
        border-radius: 9999px;
        background: rgba(16, 185, 129, 0.14);
        border: 1px solid rgba(52, 211, 153, 0.35);
        color: #6ee7b7;
        font-size: 12px;
        font-weight: 600;
      }
      .dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #34d399;
      }
      .body { padding: 28px; }
      .lead {
        font-size: 14px;
        line-height: 1.6;
        color: #475569;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
        gap: 12px;
        margin-top: 20px;
      }
      .metric {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        padding: 12px 14px;
      }
      .metric-label {
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #64748b;
      }
      .metric-value {
        margin-top: 4px;
        font-size: 14px;
        font-weight: 700;
        color: #0f172a;
      }
      .section-title {
        margin-top: 24px;
        font-size: 12px;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: #64748b;
      }
      .endpoints {
        list-style: none;
        margin-top: 10px;
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        overflow: hidden;
      }
      .endpoints li {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 11px 14px;
        font-size: 13px;
        border-bottom: 1px solid #e2e8f0;
      }
      .endpoints li:last-child { border-bottom: none; }
      .endpoints code {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 12px;
        font-weight: 600;
        color: #1d4ed8;
        background: #eff6ff;
        padding: 3px 8px;
        border-radius: 6px;
      }
      .endpoints span { color: #475569; text-align: right; }
      .actions {
        margin-top: 24px;
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
      }
      .btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 10px 16px;
        border-radius: 8px;
        font-size: 13px;
        font-weight: 600;
        text-decoration: none;
        transition: background 0.15s ease;
      }
      .btn-primary { background: #1d4ed8; color: #ffffff; }
      .btn-primary:hover { background: #1e40af; }
      .btn-secondary {
        background: #ffffff;
        color: #0f172a;
        border: 1px solid #cbd5e1;
      }
      .btn-secondary:hover { background: #f1f5f9; }
      .footer {
        background: #f8fafc;
        border-top: 1px solid #e2e8f0;
        padding: 14px 28px;
        font-size: 12px;
        color: #64748b;
        display: flex;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 8px;
      }
    </style>
  </head>
  <body>
    <main class="card">
      <header class="header">
        <div class="brand">
          <svg width="38" height="38" viewBox="0 0 38 38" fill="none" aria-hidden="true">
            <rect width="38" height="38" rx="9" fill="#1e293b" stroke="#38bdf8" stroke-width="1.5" />
            <path d="M12 26V12h3.2l7.6 9.8V12H26v14h-3.2l-7.6-9.8V26H12z" fill="#ffffff" />
            <circle cx="27.5" cy="25.5" r="2.2" fill="#38bdf8" />
          </svg>
          <div>
            <p class="brand-kicker">Nexus Corporate Services</p>
            <h1 class="brand-title">VaultPay Financial Core API</h1>
          </div>
        </div>
        <span class="badge"><span class="dot"></span>Operational</span>
      </header>

      <section class="body">
        <p class="lead">
          Zero-Trust B2B invoicing, Stripe settlement, and automated PDF receipt engine.
          Protected routes require a valid JWT bearer token or verified Stripe HMAC signature.
        </p>

        <div class="grid">
          <div class="metric">
            <p class="metric-label">Environment</p>
            <p class="metric-value">${environment}</p>
          </div>
          <div class="metric">
            <p class="metric-label">Security Layer</p>
            <p class="metric-value">JWT RBAC &bull; IDOR Lock</p>
          </div>
          <div class="metric">
            <p class="metric-label">Settlement Pipeline</p>
            <p class="metric-value">Stripe &rarr; PDF &rarr; Email</p>
          </div>
        </div>

        <p class="section-title">Core API Surface</p>
        <ul class="endpoints">
          <li><code>GET /api/health</code><span>Live JSON diagnostics</span></li>
          <li><code>POST /api/auth/login</code><span>JWT role authentication</span></li>
          <li><code>GET /api/invoices</code><span>IDOR-scoped client ledger</span></li>
          <li><code>POST /api/webhooks/stripe</code><span>HMAC-verified settlement</span></li>
        </ul>

        <div class="actions">
          ${
            safePortalUrl
              ? `<a class="btn btn-primary" href="${safePortalUrl}">Open VaultPay Web Portal &rarr;</a>`
              : ''
          }
          <a class="btn btn-secondary" href="/api/health">Inspect /api/health JSON</a>
        </div>
      </section>

      <footer class="footer">
        <span>VaultPay Financial Core &bull; REST &amp; Webhook Service</span>
        <span>Uptime: ${uptimeSeconds}s</span>
      </footer>
    </main>
  </body>
</html>`);
};