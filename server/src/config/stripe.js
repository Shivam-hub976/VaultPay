import Stripe from 'stripe';

let stripeInstance = null;

export const getStripeClient = () => {
  if (stripeInstance) {
    return stripeInstance;
  }

  const secretKey = process.env.STRIPE_SECRET_KEY;

  if (!secretKey || !secretKey.startsWith('sk_')) {
    throw new Error(
      'STRIPE_SECRET_KEY is missing or invalid in environment variables (expected sk_test_... or sk_live_...).'
    );
  }

  stripeInstance = new Stripe(secretKey);
  return stripeInstance;
};