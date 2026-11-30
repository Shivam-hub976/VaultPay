import mongoose from 'mongoose';
import Invoice from '../models/Invoice.js';
import { getStripeClient } from '../config/stripe.js';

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

  console.log(`[VaultPay Webhook] Verified Event: ${event.type} (${event.id})`);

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
        `[VaultPay Webhook] Invoice ${paidInvoice.invoiceNumber} marked PAID ($${paidInvoice.totalAmount.toFixed(2)}) | PaymentIntent: ${paymentIntentId}`
      );

      // [DAY 3 HOOK] Automated PDFKit Receipt Generation & Nodemailer Email Delivery will execute here
    } else if (event.type === 'checkout.session.expired') {
      const session = event.data.object;
      console.log(
        `[VaultPay Webhook] Checkout session expired: ${session.id} (invoiceId=${session.metadata?.invoiceId || 'unknown'})`
      );
    }

    // Always acknowledge valid Stripe events with 200 OK
    return res.status(200).json({ received: true });
  } catch (error) {
    console.error(`[VaultPay Webhook] Processing error for ${event.id}:`, error.message);
    // Return 500 on transient DB errors so Stripe automatically retries delivery
    return res.status(500).json({
      success: false,
      message: 'Internal error processing webhook event.',
    });
  }
};