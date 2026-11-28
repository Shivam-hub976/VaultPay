import { Router } from 'express';
import {
  createInvoice,
  getAllInvoicesAdmin,
  getInvoiceByIdAdmin,
  deleteUnpaidInvoiceAdmin,
} from '../controllers/invoiceController.js';
import { verifyJWT, requireRole } from '../middleware/authMiddleware.js';

const router = Router();

// Router-level Zero-Trust Lock: EVERY route below requires valid JWT + Admin role
router.use(verifyJWT, requireRole('admin'));

router.post('/', createInvoice);
router.get('/', getAllInvoicesAdmin);
router.get('/:id', getInvoiceByIdAdmin);
router.delete('/:id', deleteUnpaidInvoiceAdmin);

export default router;