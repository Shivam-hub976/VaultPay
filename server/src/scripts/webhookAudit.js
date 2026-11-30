import '../config/dns.js';
import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import { getStripeClient } from '../config/stripe.js';
import User from '../models/User.js';
import Invoice from '../models/Invoice.js';

const BASE_URL = `http://localhost:${process.env.PORT || 5000}`;

const apiRequest = async (path, { method = 'GET', token = null, body = null } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
};

const sendRawWebhook = async (rawPayload, signatureHeader = null) => {
  const headers = { 'Content-Type': 'application/json' };
  if (signatureHeader) {
    headers['stripe-signature'] = signatureHeader;
  }

  const res = await fetch(`${BASE_URL}/api/webhooks/stripe`, {
    method: 'POST',
    headers,
    body: rawPayload,
  });

  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
};

const runWebhookAudit = async () => {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret || !webhookSecret.startsWith('whsec_')) {
    console.error('[Webhook Audit] Fatal: Set a valid STRIPE_WEBHOOK_SECRET in server/.env first.');
    process.exit(1);
  }

  const stripe = getStripeClient();
  const suffix = Date.now();
  const tempEmail = `webhook.audit.${suffix}@vaultpay.test`;
  let tempInvoiceId = null;
  const results = [];

  const record = (name, passed, detail) => {
    results.push({ name, passed, detail });
    console.log(`[${passed ? 'PASS' : 'FAIL'}] ${name} — ${detail}`);
  };

  try {
    console.log(`\n=== VaultPay Webhook Cryptographic & Idempotency Audit (${BASE_URL}) ===\n`);

    // Setup: Login Admin, Register Temp Client, Create $5,000 Temp Invoice
    const adminLogin = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: {
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
      },
    });
    if (adminLogin.status !== 200) throw new Error('Admin login failed.');
    const adminToken = adminLogin.data.token;

    const regClient = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Webhook Audit Client',
        companyName: 'Audit Holdings Inc.',
        email: tempEmail,
        password: 'AuditPassword123',
      },
    });
    if (regClient.status !== 201) throw new Error('Temp client registration failed.');
    const clientToken = regClient.data.token;
    const clientId = regClient.data.user.id;

    const invRes = await apiRequest('/api/admin/invoices', {
      method: 'POST',
      token: adminToken,
      body: {
        clientId,
        title: 'Webhook Verification Audit Contract',
        dueDate: '2026-12-30',
        lineItems: [{ description: 'Compliance Retainer', quantity: 1, unitPrice: 5000 }],
      },
    });
    if (invRes.status !== 201) throw new Error('Temp invoice creation failed.');
    tempInvoiceId = invRes.data.invoice._id;
    const invoiceNumber = invRes.data.invoice.invoiceNumber;

    const buildEventPayload = ({ eventId, amountTotal }) =>
      JSON.stringify({
        id: eventId,
        object: 'event',
        type: 'checkout.session.completed',
        data: {
          object: {
            id: `cs_test_audit_${suffix}`,
            object: 'checkout.session',
            payment_status: 'paid',
            payment_intent: `pi_test_audit_${suffix}`,
            amount_total: amountTotal,
            client_reference_id: tempInvoiceId,
            metadata: {
              invoiceId: tempInvoiceId,
              invoiceNumber,
              clientId,
            },
          },
        },
      });

    // 1. Missing Signature Rejected
    const validPayload = buildEventPayload({
      eventId: `evt_test_valid_${suffix}`,
      amountTotal: 500000,
    });
    const noSig = await sendRawWebhook(validPayload, null);
    record('Missing Stripe-Signature Header Rejected', noSig.status === 400, `HTTP ${noSig.status}`);

    // 2. Forged Signature Rejected
    const forgedSig = await sendRawWebhook(validPayload, 't=1700000000,v1=forged_hmac_signature');
    record('Forged HMAC Signature Rejected', forgedSig.status === 400, `HTTP ${forgedSig.status}`);

    // 3. Valid Signature with Tampered Amount Blocked ($1 instead of $5,000)
    const tamperedAmountPayload = buildEventPayload({
      eventId: `evt_test_tampered_${suffix}`,
      amountTotal: 100,
    });
    const tamperedSig = stripe.webhooks.generateTestHeaderString({
      payload: tamperedAmountPayload,
      secret: webhookSecret,
    });
    const tamperedRes = await sendRawWebhook(tamperedAmountPayload, tamperedSig);
    const checkAfterTamper = await apiRequest(`/api/invoices/${tempInvoiceId}`, {
      token: clientToken,
    });
    record(
      'Amount Mismatch Blocked (Invoice Remains Unpaid)',
      tamperedRes.status === 200 && checkAfterTamper.data.invoice?.status === 'Unpaid',
      `Webhook HTTP ${tamperedRes.status}, DB status="${checkAfterTamper.data.invoice?.status}"`
    );

    // 4. Valid Signed Webhook Transitions Invoice to Paid
    const validSig = stripe.webhooks.generateTestHeaderString({
      payload: validPayload,
      secret: webhookSecret,
    });
    const settledRes = await sendRawWebhook(validPayload, validSig);
    const checkAfterPaid = await apiRequest(`/api/invoices/${tempInvoiceId}`, {
      token: clientToken,
    });
    record(
      'Valid HMAC Webhook Marks Invoice Paid',
      settledRes.status === 200 &&
        checkAfterPaid.data.invoice?.status === 'Paid' &&
        Boolean(checkAfterPaid.data.invoice?.paidAt),
      `Webhook HTTP ${settledRes.status}, DB status="${checkAfterPaid.data.invoice?.status}"`
    );

    // 5. Idempotency Guard on Duplicate Webhook Retry
    const duplicateRes = await sendRawWebhook(validPayload, validSig);
    record(
      'Duplicate Webhook Retry Handled Idempotently',
      duplicateRes.status === 200 && duplicateRes.data?.duplicate === true,
      `HTTP ${duplicateRes.status}, duplicate=${duplicateRes.data?.duplicate}`
    );

    // 6. Paid Invoice Blocks New Checkout Session
    const dupCheckout = await apiRequest('/api/payments/create-checkout-session', {
      method: 'POST',
      token: clientToken,
      body: { invoiceId: tempInvoiceId },
    });
    record(
      'Paid Invoice Blocks Re-Payment Checkout',
      dupCheckout.status === 409,
      `HTTP ${dupCheckout.status}`
    );

    const passedCount = results.filter((r) => r.passed).length;
    console.log(`\n=== Webhook Audit Summary: ${passedCount}/${results.length} Checks Passed ===\n`);

    if (passedCount !== results.length) {
      process.exitCode = 1;
    }
  } catch (error) {
    console.error('\n[Webhook Audit Error]', error.message);
    process.exitCode = 1;
  } finally {
    await connectDB();
    if (tempInvoiceId) await Invoice.deleteOne({ _id: tempInvoiceId });
    await User.deleteOne({ email: tempEmail });
    await mongoose.connection.close();
    console.log('[Webhook Audit Cleanup] Temporary test client and invoice removed.\n');
  }
};

runWebhookAudit();