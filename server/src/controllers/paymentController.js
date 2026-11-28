import mongoose from 'mongoose';
import Invoice from '../models/Invoice.js';
import { getStripeClient } from '../config/stripe.js';

export const createCheckoutSession = async (req, res, next) => {
  try {
    const { invoiceId } = req.body || {};

    if (!invoiceId || !mongoose.Types.ObjectId.isValid(invoiceId)) {
      return res.status(400).json({
        success: false,
        message: 'A valid invoiceId is required to initiate payment.',
      });
    }

    const invoice = await Invoice.findById(invoiceId).populate(
      'clientId',
      'name companyName email'
    );

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: 'Invoice not found.',
      });
    }

    // 1. Zero-Trust IDOR Ownership Check
    const ownerId = invoice.clientId?._id
      ? invoice.clientId._id.toString()
      : invoice.clientId.toString();

    if (ownerId !== req.user.id) {
      console.warn(
        `[VaultPay Security] Payment IDOR Blocked: user=${req.user.id} attempted checkout for invoice=${invoice._id} owned by client=${ownerId}`
      );
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only pay invoices assigned to your account.',
      });
    }

    // 2. Duplicate Payment Guard
    if (invoice.status === 'Paid') {
      return res.status(409).json({
        success: false,
        message: `Invoice ${invoice.invoiceNumber} has already been paid.`,
      });
    }

    // 3. Build Server-Authoritative Line Items directly from MongoDB (never trust req.body amounts)
    const stripeLineItems = invoice.lineItems.map((item) => ({
      price_data: {
        currency: invoice.currency || 'usd',
        product_data: {
          name: item.description,
          description: `Nexus Corporate Services — Invoice ${invoice.invoiceNumber}`,
        },
        unit_amount: Math.round(Number(item.unitPrice) * 100),
      },
      quantity: item.quantity,
    }));

    const clientBaseUrl = (process.env.CLIENT_URL || 'http://localhost:5173')
      .split(',')[0]
      .trim()
      .replace(/\/+$/, '');

    const stripe = getStripeClient();

    // 4. Create Stripe Hosted Checkout Session with non-sensitive reconciliation metadata
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      customer_email: invoice.clientId?.email || req.user.email,
      billing_address_collection: 'required',
      client_reference_id: invoice._id.toString(),
      line_items: stripeLineItems,
      metadata: {
        invoiceId: invoice._id.toString(),
        invoiceNumber: invoice.invoiceNumber,
        clientId: ownerId,
      },
      payment_intent_data: {
        description: `VaultPay Invoice ${invoice.invoiceNumber} — ${invoice.title}`,
        metadata: {
          invoiceId: invoice._id.toString(),
          invoiceNumber: invoice.invoiceNumber,
          clientId: ownerId,
        },
      },
      success_url: `${clientBaseUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}&invoice_id=${invoice._id}`,
      cancel_url: `${clientBaseUrl}/payment/cancel?invoice_id=${invoice._id}`,
    });

    // Save latest session ID for audit traceability (status remains Unpaid until Webhook fires)
    invoice.stripeSessionId = session.id;
    await invoice.save();

    return res.status(200).json({
      success: true,
      message: 'Stripe Checkout session created successfully.',
      sessionId: session.id,
      checkoutUrl: session.url,
    });
  } catch (error) {
    // Surface clear Stripe API errors without leaking secret keys
    if (error?.type?.startsWith('Stripe')) {
      console.error('[VaultPay Stripe Error]', error.type, error.message);
      return res.status(502).json({
        success: false,
        message: `Payment gateway error: ${error.message}`,
      });
    }
    return next(error);
  }
};