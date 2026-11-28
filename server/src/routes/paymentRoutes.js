import { Router } from 'express';
import { createCheckoutSession } from '../controllers/paymentController.js';
import { verifyJWT } from '../middleware/authMiddleware.js';

const router = Router();

// Every payment action requires valid JWT authentication
router.use(verifyJWT);

router.post('/create-checkout-session', createCheckoutSession);

export default router;