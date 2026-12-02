import nodemailer from 'nodemailer';

let cachedTransporter = null;

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatUSD = (amount) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);

const formatDate = (dateValue) => {
  if (!dateValue) return 'N/A';
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return 'N/A';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  }).format(parsed);
};

const getTransporter = () => {
  if (cachedTransporter) {
    return cachedTransporter;
  }

  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT) || 465;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!user || !pass) {
    throw new Error(
      'SMTP_USER and SMTP_PASS must be configured in environment variables to send emails.'
    );
  }

  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465, // true for 465 (SMTPS), false for 587 (STARTTLS)
    auth: {
      user,
      pass,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  return cachedTransporter;
};

const buildReceiptHtml = (invoice) => {
  const clientName = escapeHtml(invoice.clientId?.name || 'Valued Client');
  const companyName = escapeHtml(invoice.clientId?.companyName || 'Your Organization');
  const invoiceNumber = escapeHtml(invoice.invoiceNumber);
  const title = escapeHtml(invoice.title);
  const amountFormatted = escapeHtml(formatUSD(invoice.totalAmount));
  const settledDate = escapeHtml(formatDate(invoice.paidAt || new Date()));
  const paymentRef = escapeHtml(
    invoice.stripePaymentIntentId || invoice.stripeSessionId || 'Verified via Stripe'
  );

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Payment Receipt ${invoiceNumber}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f8fafc;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
            <!-- Header -->
            <tr>
              <td style="background-color:#0f172a;padding:24px 28px;color:#ffffff;">
                <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#38bdf8;">
                  VaultPay Financial Core
                </p>
                <h1 style="margin:6px 0 0;font-size:20px;font-weight:700;color:#ffffff;">
                  Nexus Corporate Services
                </h1>
                <p style="margin:4px 0 0;font-size:12px;color:#cbd5e1;">
                  350 Fifth Avenue, Suite 4200 &bull; New York, NY 10118
                </p>
              </td>
            </tr>

            <!-- Body -->
            <tr>
              <td style="padding:28px;">
                <span style="display:inline-block;padding:4px 12px;border-radius:9999px;background-color:#ecfdf5;border:1px solid #a7f3d0;color:#065f46;font-size:11px;font-weight:700;letter-spacing:0.6px;text-transform:uppercase;">
                  Payment Confirmed &bull; PAID
                </span>

                <p style="margin:18px 0 0;font-size:15px;line-height:1.6;color:#1e293b;">
                  Dear ${clientName},
                </p>
                <p style="margin:10px 0 0;font-size:14px;line-height:1.6;color:#475569;">
                  Thank you for your payment. We have cryptographically confirmed settlement for
                  <strong>${companyName}</strong> via Stripe. Your official PDF receipt is attached to this email.
                </p>

                <!-- Summary Box -->
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:22px;background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;">
                  <tr>
                    <td style="padding:14px 18px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#64748b;">
                      Invoice Number
                    </td>
                    <td align="right" style="padding:14px 18px;border-bottom:1px solid #e2e8f0;font-size:13px;font-weight:700;font-family:Consolas,Menlo,monospace;color:#0f172a;">
                      ${invoiceNumber}
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:14px 18px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#64748b;">
                      Engagement
                    </td>
                    <td align="right" style="padding:14px 18px;border-bottom:1px solid #e2e8f0;font-size:13px;font-weight:600;color:#0f172a;">
                      ${title}
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:14px 18px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#64748b;">
                      Settlement Date
                    </td>
                    <td align="right" style="padding:14px 18px;border-bottom:1px solid #e2e8f0;font-size:13px;font-weight:600;color:#0f172a;">
                      ${settledDate}
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:14px 18px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#64748b;">
                      Stripe Reference
                    </td>
                    <td align="right" style="padding:14px 18px;border-bottom:1px solid #e2e8f0;font-size:12px;font-family:Consolas,Menlo,monospace;color:#334155;">
                      ${paymentRef}
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:16px 18px;font-size:14px;font-weight:700;color:#0f172a;">
                      Amount Paid (USD)
                    </td>
                    <td align="right" style="padding:16px 18px;font-size:16px;font-weight:700;color:#065f46;">
                      ${amountFormatted}
                    </td>
                  </tr>
                </table>

                <p style="margin:20px 0 0;font-size:13px;line-height:1.6;color:#64748b;">
                  You can also review your billing history or download receipts anytime inside the
                  VaultPay Client Portal.
                </p>
              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td style="background-color:#f8fafc;border-top:1px solid #e2e8f0;padding:18px 28px;text-align:center;">
                <p style="margin:0;font-size:12px;color:#64748b;">
                  Automated dispatch from VaultPay Financial Core &bull; Nexus Corporate Services
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
};

const sendViaBrevoHttps = async ({
  recipient,
  recipientName,
  subject,
  html,
  text,
  filename,
  pdfBuffer,
}) => {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL || process.env.SMTP_USER;

  if (!senderEmail) {
    throw new Error(
      'BREVO_SENDER_EMAIL (or SMTP_USER) must be set for Brevo HTTPS delivery.'
    );
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        accept: 'application/json',
        'api-key': apiKey,
      },
      signal: controller.signal,
      body: JSON.stringify({
        sender: {
          name: 'Nexus Corporate Services',
          email: senderEmail,
        },
        to: [{ email: recipient, name: recipientName }],
        subject,
        htmlContent: html,
        textContent: text,
        attachment: [
          {
            name: filename,
            content: pdfBuffer.toString('base64'),
          },
        ],
      }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        `Brevo API error (${response.status}): ${data.message || response.statusText}`
      );
    }

    return {
      messageId: data.messageId || 'brevo-dispatched',
      accepted: [recipient],
      recipient,
    };
  } finally {
    clearTimeout(timeoutId);
  }
};

export const sendPaymentReceiptEmail = async ({ invoice, pdfBuffer }) => {
  const recipient = invoice?.clientId?.email;
  const recipientName = invoice?.clientId?.name || 'Valued Client';

  if (!recipient) {
    throw new Error(
      `Cannot send receipt email for invoice ${invoice?.invoiceNumber || 'unknown'}: missing client email.`
    );
  }

  if (!Buffer.isBuffer(pdfBuffer) || pdfBuffer.length === 0) {
    throw new Error('Cannot send receipt email: valid PDF buffer is required.');
  }

  const filename = `VaultPay-Receipt-${invoice.invoiceNumber}.pdf`;
  const subject = `Payment Receipt: ${invoice.invoiceNumber} — Nexus Corporate Services (${formatUSD(invoice.totalAmount)})`;
  const html = buildReceiptHtml(invoice);

  const plainText = [
    `Dear ${recipientName},`,
    '',
    `Payment for Invoice ${invoice.invoiceNumber} (${invoice.title}) has been confirmed via Stripe.`,
    `Amount Paid: ${formatUSD(invoice.totalAmount)}`,
    `Settlement Date: ${formatDate(invoice.paidAt || new Date())}`,
    `Stripe Payment Ref: ${invoice.stripePaymentIntentId || invoice.stripeSessionId || 'Verified'}`,
    '',
    'Your official PAID PDF receipt is attached to this email.',
    '',
    'Nexus Corporate Services — VaultPay Financial Core',
  ].join('\n');

  // Use Brevo HTTPS API (port 443) on cloud platforms like Render Free Tier where SMTP ports are blocked
  if (process.env.BREVO_API_KEY) {
    return sendViaBrevoHttps({
      recipient,
      recipientName,
      subject,
      html,
      text: plainText,
      filename,
      pdfBuffer,
    });
  }

  const transporter = getTransporter();
  const fromAddress =
    process.env.EMAIL_FROM || `Nexus Corporate Services <${process.env.SMTP_USER}>`;

  const info = await transporter.sendMail({
    from: fromAddress,
    to: recipient,
    subject,
    text: plainText,
    html,
    attachments: [
      {
        filename,
        content: pdfBuffer,
        contentType: 'application/pdf',
      },
    ],
  });

  return {
    messageId: info.messageId,
    accepted: info.accepted,
    recipient,
  };
};