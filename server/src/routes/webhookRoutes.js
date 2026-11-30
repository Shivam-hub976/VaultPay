import express, { Router } from 'express';
import { handleStripeWebhook } from '../controllers/webhookController.js';

const router = Router();

// express.raw preserves the exact byte buffer required by stripe.webhooks.constructEvent()
router.post(
  '/stripe',
  express.raw({ type: 'application/json', limit: '1mb' }),
  handleStripeWebhook
);

export default router;