import crypto from 'node:crypto';
import mongoose from 'mongoose';
import Invoice from '../models/Invoice.js';
import User from '../models/User.js';
import { createInvoiceSchema } from '../validators/invoiceValidator.js';
import { generateReceiptPdfBuffer } from '../services/pdfService.js';

const formatValidationErrors = (issues) =>
  issues.map((issue) => ({
    field: issue.path.join('.') || 'body',
    message: issue.message,
  }));

// Non-sequential invoice numbers add defense-in-depth against enumeration
const generateInvoiceNumber = () => {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `VP-${year}-${suffix}`;
};

// =========================================================
// ADMIN CONTROLLERS (Guarded by verifyJWT + requireRole('admin'))
// =========================================================

export const createInvoice = async (req, res, next) => {
  try {
    const parsed = createInvoiceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: 'Invoice validation failed',
        errors: formatValidationErrors(parsed.error.issues),
      });
    }

    const { clientId, title, dueDate, lineItems, notes } = parsed.data;

    // Verify target client exists and is actually a client account
    const client = await User.findOne({ _id: clientId, role: 'client' })
      .select('_id name companyName email')
      .lean();

    if (!client) {
      return res.status(404).json({
        success: false,
        message: 'Target client account not found',
      });
    }

    const invoice = await Invoice.create({
      invoiceNumber: generateInvoiceNumber(),
      clientId: client._id,
      createdBy: req.user.id,
      title,
      lineItems,
      dueDate: new Date(dueDate),
      notes,
      status: 'Unpaid',
    });

    const populatedInvoice = await Invoice.findById(invoice._id)
      .populate('clientId', 'name companyName email')
      .populate('createdBy', 'name email')
      .lean();

    return res.status(201).json({
      success: true,
      message: 'Invoice created successfully',
      invoice: populatedInvoice,
    });
  } catch (error) {
    return next(error);
  }
};

export const getAllInvoicesAdmin = async (req, res, next) => {
  try {
    const allowedStatuses = ['Unpaid', 'Paid', 'Overdue'];
    const filter = {};

    if (req.query.status && allowedStatuses.includes(req.query.status)) {
      filter.status = req.query.status;
    }

    const invoices = await Invoice.find(filter)
      .populate('clientId', 'name companyName email')
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 })
      .lean();

    // Financial summary metrics for Admin Dashboard
    const summary = invoices.reduce(
      (acc, inv) => {
        acc.totalBilledCents += inv.totalAmountCents;
        if (inv.status === 'Paid') {
          acc.totalCollectedCents += inv.totalAmountCents;
          acc.paidCount += 1;
        } else {
          acc.totalOutstandingCents += inv.totalAmountCents;
          acc.unpaidCount += 1;
        }
        return acc;
      },
      {
        totalBilledCents: 0,
        totalCollectedCents: 0,
        totalOutstandingCents: 0,
        paidCount: 0,
        unpaidCount: 0,
      }
    );

    return res.status(200).json({
      success: true,
      count: invoices.length,
      summary: {
        totalBilled: Number((summary.totalBilledCents / 100).toFixed(2)),
        totalCollected: Number((summary.totalCollectedCents / 100).toFixed(2)),
        totalOutstanding: Number((summary.totalOutstandingCents / 100).toFixed(2)),
        paidCount: summary.paidCount,
        unpaidCount: summary.unpaidCount,
      },
      invoices,
    });
  } catch (error) {
    return next(error);
  }
};

export const getInvoiceByIdAdmin = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid invoice ID format',
      });
    }

    const invoice = await Invoice.findById(id)
      .populate('clientId', 'name companyName email')
      .populate('createdBy', 'name email')
      .lean();

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: 'Invoice not found',
      });
    }

    return res.status(200).json({
      success: true,
      invoice,
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteUnpaidInvoiceAdmin = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid invoice ID format',
      });
    }

    const invoice = await Invoice.findById(id);

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: 'Invoice not found',
      });
    }

    // Financial audit immutability: paid invoices cannot be erased
    if (invoice.status === 'Paid') {
      return res.status(409).json({
        success: false,
        message: 'Paid invoices are immutable financial records and cannot be deleted.',
      });
    }

    await invoice.deleteOne();

    return res.status(200).json({
      success: true,
      message: `Unpaid invoice ${invoice.invoiceNumber} deleted successfully`,
    });
  } catch (error) {
    return next(error);
  }
};

// =========================================================
// CLIENT / ZERO-TRUST IDOR-PROTECTED CONTROLLERS
// =========================================================

export const getMyInvoices = async (req, res, next) => {
  try {
    // Strictly scope query to the authenticated user's ID from verified JWT
    const filter = req.user.role === 'admin' ? {} : { clientId: req.user.id };

    const invoices = await Invoice.find(filter)
      .populate('clientId', 'name companyName email')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: invoices.length,
      invoices,
    });
  } catch (error) {
    return next(error);
  }
};

export const getInvoiceById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid invoice ID format',
      });
    }

    const invoice = await Invoice.findById(id)
      .populate('clientId', 'name companyName email')
      .populate('createdBy', 'name email')
      .lean();

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: 'Invoice not found',
      });
    }

    // ZERO-TRUST IDOR OWNERSHIP CHECK
    const ownerId = invoice.clientId?._id
      ? invoice.clientId._id.toString()
      : invoice.clientId.toString();

    if (req.user.role !== 'admin' && ownerId !== req.user.id) {
      console.warn(
        `[VaultPay Security] IDOR Blocked: client=${req.user.id} attempted to access invoice=${invoice._id} owned by client=${ownerId}`
      );
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you are not authorized to access this invoice.',
      });
    }

    return res.status(200).json({
      success: true,
      invoice,
    });
  } catch (error) {
    return next(error);
  }
};

export const downloadInvoiceReceipt = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid invoice ID format',
      });
    }

    const invoice = await Invoice.findById(id)
      .populate('clientId', 'name companyName email')
      .populate('createdBy', 'name email')
      .lean();

    if (!invoice) {
      return res.status(404).json({
        success: false,
        message: 'Invoice not found',
      });
    }

    // ZERO-TRUST IDOR OWNERSHIP CHECK
    const ownerId = invoice.clientId?._id
      ? invoice.clientId._id.toString()
      : invoice.clientId.toString();

    if (req.user.role !== 'admin' && ownerId !== req.user.id) {
      console.warn(
        `[VaultPay Security] Receipt IDOR Blocked: client=${req.user.id} attempted to download receipt for invoice=${invoice._id} owned by client=${ownerId}`
      );
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you are not authorized to download this receipt.',
      });
    }

    // Only settled invoices may issue an official PAID receipt
    if (invoice.status !== 'Paid') {
      return res.status(409).json({
        success: false,
        message: 'Receipt is only available after payment is verified and marked Paid.',
      });
    }

    const pdfBuffer = await generateReceiptPdfBuffer(invoice);
    const safeFilename = `VaultPay-Receipt-${invoice.invoiceNumber}.pdf`;

    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${safeFilename}"`,
      'Content-Length': pdfBuffer.length,
      'Cache-Control': 'private, no-store',
    });

    return res.status(200).send(pdfBuffer);
  } catch (error) {
    return next(error);
  }
};