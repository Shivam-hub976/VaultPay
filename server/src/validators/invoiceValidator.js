import { z } from 'zod';

const objectIdRegex = /^[a-f\d]{24}$/i;
const sanitizePlainText = (val) => val.replace(/[<>]/g, '').trim();

const lineItemSchema = z.object({
  description: z
    .string({ required_error: 'Line item description is required' })
    .transform(sanitizePlainText)
    .pipe(
      z
        .string()
        .min(2, 'Description must be at least 2 characters')
        .max(200, 'Description cannot exceed 200 characters')
    ),
  quantity: z
    .number({ invalid_type_error: 'Quantity must be a number' })
    .int('Quantity must be a whole number')
    .min(1, 'Quantity must be at least 1')
    .max(10000, 'Quantity cannot exceed 10,000'),
  unitPrice: z
    .number({ invalid_type_error: 'Unit price must be a number' })
    .min(1, 'Unit price must be at least $1')
    .max(1000000, 'Unit price cannot exceed $1,000,000'),
});

export const createInvoiceSchema = z.object({
  clientId: z
    .string({ required_error: 'Client ID is required' })
    .trim()
    .regex(objectIdRegex, 'Invalid Client ID format'),
  title: z
    .string({ required_error: 'Invoice title is required' })
    .transform(sanitizePlainText)
    .pipe(
      z
        .string()
        .min(3, 'Invoice title must be at least 3 characters')
        .max(150, 'Invoice title cannot exceed 150 characters')
    ),
  dueDate: z
    .string({ required_error: 'Due date is required' })
    .refine((val) => !Number.isNaN(Date.parse(val)), 'Please provide a valid due date'),
  lineItems: z
    .array(lineItemSchema, { required_error: 'Line items are required' })
    .min(1, 'At least one line item is required')
    .max(25, 'Maximum 25 line items per invoice'),
  notes: z
    .string()
    .optional()
    .default('')
    .transform(sanitizePlainText)
    .pipe(z.string().max(500, 'Notes cannot exceed 500 characters')),
});