import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  registerClient,
  loginUser,
  getCurrentUser,
  listClients,
} from '../controllers/authController.js';
import { verifyJWT, requireRole } from '../middleware/authMiddleware.js';

const router = Router();

// Tighter limiter strictly for credential submission routes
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

// Public Auth Routes
router.post('/register', authLimiter, registerClient);
router.post('/login', authLimiter, loginUser);

// Protected Routes
router.get('/me', verifyJWT, getCurrentUser);
router.get('/clients', verifyJWT, requireRole('admin'), listClients);

export default router;