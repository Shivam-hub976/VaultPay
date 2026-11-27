import mongoose from 'mongoose';

const lineItemSchema = new mongoose.Schema(
  {
    description: {
      type: String,
      required: [true, 'Line item description is required'],
      trim: true,
      maxlength: [200, 'Description cannot exceed 200 characters'],
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [1, 'Quantity must be at least 1'],
    },
    unitPrice: {
      type: Number,
      required: [true, 'Unit price is required'],
      min: [0.01, 'Unit price must be greater than 0'],
    },
  },
  { _id: false }
);

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Client reference is required'],
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Admin creator reference is required'],
    },
    title: {
      type: String,
      required: [true, 'Invoice title is required'],
      trim: true,
      maxlength: [150, 'Title cannot exceed 150 characters'],
    },
    lineItems: {
      type: [lineItemSchema],
      validate: {
        validator: (items) => Array.isArray(items) && items.length > 0,
        message: 'An invoice must include at least one line item',
      },
    },
    totalAmount: {
      type: Number,
      required: true,
      min: [1, 'Total amount must be at least $1'],
    },
    totalAmountCents: {
      type: Number,
      required: true,
      min: [100, 'Total amount in cents must be at least 100'],
    },
    currency: {
      type: String,
      default: 'usd',
      lowercase: true,
      enum: ['usd'],
    },
    status: {
      type: String,
      enum: ['Unpaid', 'Paid', 'Overdue'],
      default: 'Unpaid',
      index: true,
    },
    dueDate: {
      type: Date,
      required: [true, 'Due date is required'],
    },
    paidAt: {
      type: Date,
      default: null,
    },
    stripeSessionId: {
      type: String,
      default: null,
      sparse: true,
      index: true,
    },
    stripePaymentIntentId: {
      type: String,
      default: null,
    },
    receiptSent: {
      type: Boolean,
      default: false,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for fast, client-scoped dashboard queries
invoiceSchema.index({ clientId: 1, createdAt: -1 });

// Server-side financial calculation (prevents client-supplied total tampering & float drift)
invoiceSchema.pre('validate', async function () {
  if (Array.isArray(this.lineItems) && this.lineItems.length > 0) {
    const exactCents = this.lineItems.reduce((sum, item) => {
      const unitCents = Math.round(Number(item.unitPrice) * 100);
      return sum + unitCents * Number(item.quantity);
    }, 0);

    this.totalAmountCents = exactCents;
    this.totalAmount = Number((exactCents / 100).toFixed(2));
  }
});

const Invoice = mongoose.model('Invoice', invoiceSchema);

export default Invoice;