import '../config/dns.js';
import 'dotenv/config';
import { generateReceiptPdfBuffer } from '../services/pdfService.js';
import { sendPaymentReceiptEmail } from '../services/emailService.js';

const runEmailTest = async () => {
  const targetEmail = process.env.SMTP_USER;

  if (!targetEmail) {
    console.error('[VaultPay Email Test] Fatal: SMTP_USER is not set in server/.env');
    process.exit(1);
  }

  console.log(`[VaultPay Email Test] Generating test PDF and sending to ${targetEmail}...`);

  const mockInvoice = {
    invoiceNumber: 'VP-2026-TEST01',
    title: 'SMTP & Automated PDF Receipt Verification',
    createdAt: new Date(),
    dueDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
    paidAt: new Date(),
    totalAmount: 7500,
    stripePaymentIntentId: 'pi_test_smtp_verification_001',
    notes: 'Automated verification run for VaultPay Step 3.2.',
    clientId: {
      name: 'Marcus Vance',
      companyName: 'Apex Logistics LLC',
      email: targetEmail,
    },
    lineItems: [
      { description: 'M&A Advisory Retainer', quantity: 1, unitPrice: 5000 },
      { description: 'Compliance Architecture Review', quantity: 1, unitPrice: 2500 },
    ],
  };

  try {
    const pdfBuffer = await generateReceiptPdfBuffer(mockInvoice);
    console.log(`[VaultPay Email Test] PDF Buffer generated (${pdfBuffer.length} bytes).`);

    const result = await sendPaymentReceiptEmail({
      invoice: mockInvoice,
      pdfBuffer,
    });

    console.log(
      `[VaultPay Email Test] SUCCESS — Dispatched to ${result.recipient} | MessageID: ${result.messageId}`
    );
  } catch (error) {
    console.error('[VaultPay Email Test] FAILED:', error.message);
    process.exit(1);
  }
};

runEmailTest();