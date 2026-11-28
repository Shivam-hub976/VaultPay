import { Router } from 'express';
import { getMyInvoices, getInvoiceById } from '../controllers/invoiceController.js';
import { verifyJWT } from '../middleware/authMiddleware.js';

const router = Router();

// Every invoice endpoint requires valid authentication
router.use(verifyJWT);

router.get('/', getMyInvoices);
router.get('/:id', getInvoiceById);

export default router;