import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import authRoutes from './routes/authRoutes.js';
import adminInvoiceRoutes from './routes/adminInvoiceRoutes.js';
import invoiceRoutes from './routes/invoiceRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import webhookRoutes from './routes/webhookRoutes.js';
import { errorHandler } from './middleware/errorHandler.js';
import { getApiStatusPage } from './controllers/rootController.js';

const app = express();

// Trust first reverse proxy (required on Render/Vercel so express-rate-limit reads real client IPs)
app.set('trust proxy', 1);

// 1. Security HTTP Headers
app.use(helmet());

// 2. Strict CORS Policy
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim());

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);

// 3. Stripe Webhook Route (MUST be mounted BEFORE express.json() and user apiLimiter)
app.use('/api/webhooks', webhookRoutes);

// 4. Body Parsers with Payload Limit (for all standard JSON API routes)
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: false, limit: '10kb' }));

// 5. Rate Limiting on API Routes
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests from this IP. Please try again after 15 minutes.',
  },
});
app.use('/api', apiLimiter);

app.get('/', getApiStatusPage);

// 6. Health Check Route
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    service: 'VaultPay Financial Core API',
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
  });
});

// 7. API Routes
app.use('/api/auth', authRoutes);
app.use('/api/admin/invoices', adminInvoiceRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/payments', paymentRoutes);

// 8. 404 Catch-All for Unknown Routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.method} ${req.originalUrl} not found`,
  });
});

// 9. Centralized Error Handler (MUST be last)
app.use(errorHandler);

export default app;