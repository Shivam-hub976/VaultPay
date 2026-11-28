import '../config/dns.js';
import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import User from '../models/User.js';
import Invoice from '../models/Invoice.js';

const BASE_URL = `http://localhost:${process.env.PORT || 5000}`;

const request = async (path, { method = 'GET', token = null, body = null } = {}) => {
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

const runAudit = async () => {
  const suffix = Date.now();
  const tempEmails = [
    `audit.clienta.${suffix}@vaultpay.test`,
    `audit.clientb.${suffix}@vaultpay.test`,
  ];
  const createdInvoiceIds = [];
  const results = [];

  const record = (name, passed, detail) => {
    results.push({ name, passed, detail });
    const badge = passed ? 'PASS' : 'FAIL';
    console.log(`[${badge}] ${name} — ${detail}`);
  };

  try {
    console.log(`\n=== VaultPay Zero-Trust Security Audit (${BASE_URL}) ===\n`);

    // 1. Admin Login
    const adminLogin = await request('/api/auth/login', {
      method: 'POST',
      body: {
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
      },
    });

    if (adminLogin.status !== 200 || !adminLogin.data.token) {
      throw new Error(
        `Admin login failed (status ${adminLogin.status}). Ensure server is running and admin is seeded.`
      );
    }
    const adminToken = adminLogin.data.token;

    // 2. Privilege Escalation Check on Register (Client A sends role: "admin")
    const regA = await request('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Audit Client A',
        companyName: 'Audit Alpha Corp',
        email: tempEmails[0],
        password: 'AuditPassword123',
        role: 'admin',
      },
    });
    record(
      'Privilege Escalation Blocked on Register',
      regA.status === 201 && regA.data.user?.role === 'client',
      `HTTP ${regA.status}, assigned role="${regA.data.user?.role}"`
    );

    const regB = await request('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Audit Client B',
        companyName: 'Audit Beta Corp',
        email: tempEmails[1],
        password: 'AuditPassword123',
      },
    });
    if (regB.status !== 201) throw new Error('Failed to register Audit Client B');

    const clientAToken = regA.data.token;
    const clientAId = regA.data.user.id;
    const clientBToken = regB.data.token;
    const clientBId = regB.data.user.id;

    // 3. Server-Authoritative Total & Status Tampering Check
    const invA = await request('/api/admin/invoices', {
      method: 'POST',
      token: adminToken,
      body: {
        clientId: clientAId,
        title: 'Audit Retainer Alpha',
        dueDate: '2026-12-30',
        lineItems: [{ description: 'Security Advisory', quantity: 1, unitPrice: 5000 }],
        status: 'Paid', // Attempted tampering
        totalAmount: 1, // Attempted tampering
      },
    });
    const invoiceAId = invA.data.invoice?._id;
    if (invoiceAId) createdInvoiceIds.push(invoiceAId);

    record(
      'Status & Total Tampering Rejected',
      invA.status === 201 &&
        invA.data.invoice?.status === 'Unpaid' &&
        invA.data.invoice?.totalAmount === 5000,
      `HTTP ${invA.status}, status="${invA.data.invoice?.status}", total=$${invA.data.invoice?.totalAmount}`
    );

    const invB = await request('/api/admin/invoices', {
      method: 'POST',
      token: adminToken,
      body: {
        clientId: clientBId,
        title: 'Audit Retainer Beta',
        dueDate: '2026-12-30',
        lineItems: [{ description: 'Tax Compliance', quantity: 1, unitPrice: 9000 }],
      },
    });
    const invoiceBId = invB.data.invoice?._id;
    if (invoiceBId) createdInvoiceIds.push(invoiceBId);

    // 4. Unauthenticated Request Rejected
    const noAuth = await request('/api/invoices');
    record(
      'Unauthenticated Access Blocked',
      noAuth.status === 401,
      `GET /api/invoices -> HTTP ${noAuth.status}`
    );

    // 5. RBAC: Client A attacks GET /api/admin/invoices
    const rbacGet = await request('/api/admin/invoices', { token: clientAToken });
    record(
      'RBAC Blocked: Client GET /api/admin/invoices',
      rbacGet.status === 403,
      `HTTP ${rbacGet.status}`
    );

    // 6. RBAC: Client A attacks POST /api/admin/invoices
    const rbacPost = await request('/api/admin/invoices', {
      method: 'POST',
      token: clientAToken,
      body: {
        clientId: clientAId,
        title: 'Unauthorized Invoice',
        dueDate: '2026-12-30',
        lineItems: [{ description: 'Hack', quantity: 1, unitPrice: 100 }],
      },
    });
    record(
      'RBAC Blocked: Client POST /api/admin/invoices',
      rbacPost.status === 403,
      `HTTP ${rbacPost.status}`
    );

    // 7. RBAC: Client A attacks DELETE /api/admin/invoices/:id
    const rbacDelete = await request(`/api/admin/invoices/${invoiceAId}`, {
      method: 'DELETE',
      token: clientAToken,
    });
    record(
      'RBAC Blocked: Client DELETE /api/admin/invoices/:id',
      rbacDelete.status === 403,
      `HTTP ${rbacDelete.status}`
    );

    // 8. Query Parameter Injection Scoping Check
    const scopedList = await request(`/api/invoices?clientId=${clientBId}`, {
      token: clientAToken,
    });
    const onlyOwnsA =
      scopedList.status === 200 &&
      scopedList.data.count === 1 &&
      scopedList.data.invoices[0]._id === invoiceAId;
    record(
      'Client List Strictly Scoped (Ignores clientId Query Param)',
      onlyOwnsA,
      `HTTP ${scopedList.status}, returned count=${scopedList.data.count}`
    );

    // 9. Valid Owner Access (Client A -> Invoice A)
    const ownerRead = await request(`/api/invoices/${invoiceAId}`, { token: clientAToken });
    record(
      'Owner Can Access Own Invoice',
      ownerRead.status === 200 && ownerRead.data.invoice?._id === invoiceAId,
      `HTTP ${ownerRead.status}`
    );

    // 10. Core IDOR Attack (Client A -> Client B's Invoice)
    const idorAtoB = await request(`/api/invoices/${invoiceBId}`, { token: clientAToken });
    record(
      'IDOR Blocked: Client A -> Client B Invoice',
      idorAtoB.status === 403,
      `HTTP ${idorAtoB.status} ("${idorAtoB.data.message}")`
    );

    // 11. Reverse IDOR Attack (Client B -> Client A's Invoice)
    const idorBtoA = await request(`/api/invoices/${invoiceAId}`, { token: clientBToken });
    record(
      'IDOR Blocked: Client B -> Client A Invoice',
      idorBtoA.status === 403,
      `HTTP ${idorBtoA.status}`
    );

    // 12. Malformed ObjectId Resilience
    const badId = await request('/api/invoices/invalid-object-id-999', {
      token: clientAToken,
    });
    record(
      'Malformed ObjectId Handled Cleanly',
      badId.status === 400,
      `HTTP ${badId.status}`
    );

    const passedCount = results.filter((r) => r.passed).length;
    console.log(`\n=== Audit Summary: ${passedCount}/${results.length} Checks Passed ===\n`);

    if (passedCount !== results.length) {
      process.exitCode = 1;
    }
  } catch (error) {
    console.error('\n[Audit Error]', error.message);
    process.exitCode = 1;
  } finally {
    // Clean up temporary audit records so database stays spotless
    await connectDB();
    if (createdInvoiceIds.length > 0) {
      await Invoice.deleteMany({ _id: { $in: createdInvoiceIds } });
    }
    await User.deleteMany({ email: { $in: tempEmails } });
    await mongoose.connection.close();
    console.log('[Audit Cleanup] Temporary test users and invoices removed.\n');
  }
};

runAudit();