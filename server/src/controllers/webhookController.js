import mongoose from 'mongoose';
import Invoice from '../models/Invoice.js';
import { getStripeClient } from '../config/stripe.js';
import { generateReceiptPdfBuffer } from '../services/pdfService.js';
import { sendPaymentReceiptEmail } from '../services/emailService.js';

export const handleStripeWebhook = async (req, res) => {
  const signature = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret || !webhookSecret.startsWith('whsec_')) {
    console.error('[VaultPay Webhook] Fatal: STRIPE_WEBHOOK_SECRET is not configured.');
    return res.status(500).json({
      success: false,
      message: 'Webhook secret is not configured on the server.',
    });
  }

  if (!signature) {
    console.warn('[VaultPay Security] Webhook Rejected: missing stripe-signature header.');
    return res.status(400).json({
      success: false,
      message: 'Missing stripe-signature header.',
    });
  }

  let event;

  try {
    const stripe = getStripeClient();
    // Cryptographically verify payload integrity and timestamp tolerance using raw Buffer
    event = stripe.webhooks.constructEvent(req.body, signature, webhookSecret);
  } catch (error) {
    console.warn(
      `[VaultPay Security] Webhook Signature Verification Failed: ${error.message}`
    );
    return res.status(400).json({
      success: false,
      message: 'Webhook signature verification failed.',
    });
  }

  console.log(`[VaultPay Webhook] 1/4 Verified Event: ${event.type} (${event.id})`);

  try {
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;

      // Ensure funds are actually settled (not pending async bank transfer)
      if (session.payment_status !== 'paid') {
        console.log(
          `[VaultPay Webhook] Session ${session.id} payment_status is "${session.payment_status}". Skipping settlement.`
        );
        return res.status(200).json({ received: true });
      }

      const invoiceId = session.metadata?.invoiceId || session.client_reference_id;

      if (!invoiceId || !mongoose.Types.ObjectId.isValid(invoiceId)) {
        console.error(
          `[VaultPay Webhook] Missing or invalid invoiceId metadata on session ${session.id}`
        );
        return res.status(200).json({ received: true });
      }

      // Fetch invoice first to verify financial integrity before mutating state
      const existingInvoice = await Invoice.findById(invoiceId).lean();

      if (!existingInvoice) {
        console.error(`[VaultPay Webhook] Invoice ${invoiceId} not found in database.`);
        return res.status(200).json({ received: true });
      }

      if (
        typeof session.amount_total === 'number' &&
        session.amount_total !== existingInvoice.totalAmountCents
      ) {
        console.error(
          `[VaultPay Security] Amount mismatch on invoice ${existingInvoice.invoiceNumber}: expected ${existingInvoice.totalAmountCents} cents, Stripe charged ${session.amount_total} cents.`
        );
        return res.status(200).json({ received: true });
      }

      const paymentIntentId =
        typeof session.payment_intent === 'string'
          ? session.payment_intent
          : session.payment_intent?.id || null;

      // Atomic idempotent transition: only succeeds once even under concurrent webhook retries
      const paidInvoice = await Invoice.findOneAndUpdate(
        { _id: invoiceId, status: { $ne: 'Paid' } },
        {
          $set: {
            status: 'Paid',
            paidAt: new Date(),
            stripeSessionId: session.id,
            stripePaymentIntentId: paymentIntentId,
          },
        },
        { new: true }
      ).populate('clientId', 'name companyName email');

      if (!paidInvoice) {
        console.log(
          `[VaultPay Webhook] Idempotent skip: Invoice ${existingInvoice.invoiceNumber} is already Paid.`
        );
        return res.status(200).json({ received: true, duplicate: true });
      }

      console.log(
        `[VaultPay Webhook] 2/4 Database Updated: Invoice ${paidInvoice.invoiceNumber} marked PAID ($${paidInvoice.totalAmount.toFixed(2)}) | PaymentIntent: ${paymentIntentId}`
      );

      // Automated Post-Settlement Pipeline: PDFKit Receipt -> Nodemailer Dispatch
      let receiptSent = false;

      try {
        const pdfBuffer = await generateReceiptPdfBuffer(paidInvoice);
        console.log(
          `[VaultPay Pipeline] 3/4 PDF Receipt Generated: VaultPay-Receipt-${paidInvoice.invoiceNumber}.pdf (${pdfBuffer.length} bytes)`
        );

        const recipientEmail = paidInvoice.clientId?.email || '';

        if (recipientEmail.endsWith('.test')) {
          console.log(
            `[VaultPay Pipeline] 4/4 Reserved test address (${recipientEmail}) — skipping external SMTP dispatch.`
          );
        } else {
          const mailResult = await sendPaymentReceiptEmail({
            invoice: paidInvoice,
            pdfBuffer,
          });

          receiptSent = true;
          await Invoice.updateOne(
            { _id: paidInvoice._id },
            { $set: { receiptSent: true } }
          );

          console.log(
            `[VaultPay Pipeline] 4/4 Receipt Email Dispatched -> ${mailResult.recipient} | MessageID: ${mailResult.messageId}`
          );
        }
      } catch (pipelineError) {
        // Payment is already settled in MongoDB — log cleanly without failing Stripe's 200 ACK
        console.error(
          `[VaultPay Pipeline] Receipt automation failed for ${paidInvoice.invoiceNumber}: ${pipelineError.message}`
        );
      }

      return res.status(200).json({
        received: true,
        invoiceNumber: paidInvoice.invoiceNumber,
        receiptSent,
      });
    } else if (event.type === 'checkout.session.expired') {
      const session = event.data.object;
      console.log(
        `[VaultPay Webhook] Checkout session expired: ${session.id} (invoiceId=${session.metadata?.invoiceId || 'unknown'})`
      );
    }

    return res.status(200).json({ received: true });
  } catch (error) {
    console.error(`[VaultPay Webhook] Processing error for ${event.id}:`, error.message);
    return res.status(500).json({
      success: false,
      message: 'Internal error processing webhook event.',
    });
  }
};