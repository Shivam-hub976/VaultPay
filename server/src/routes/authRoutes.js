import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { registerClient, loginUser } from '../controllers/authController.js';

const router = Router();

// Tighter limiter specifically for authentication endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again in 15 minutes.',
  },
});

router.use(authLimiter);

router.post('/register', registerClient);
router.post('/login', loginUser);

export default router;