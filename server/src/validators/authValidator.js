import { z } from 'zod';

const sanitizePlainText = (val) => val.replace(/[<>]/g, '').trim();

export const registerSchema = z.object({
  name: z
    .string({ required_error: 'Full name is required' })
    .transform(sanitizePlainText)
    .pipe(
      z
        .string()
        .min(2, 'Name must be at least 2 characters')
        .max(100, 'Name cannot exceed 100 characters')
    ),
  companyName: z
    .string()
    .optional()
    .default('Independent Client')
    .transform(sanitizePlainText)
    .pipe(z.string().max(120, 'Company name cannot exceed 120 characters')),
  email: z
    .string({ required_error: 'Email address is required' })
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address'),
  password: z
    .string({ required_error: 'Password is required' })
    .min(8, 'Password must be at least 8 characters')
    .max(72, 'Password cannot exceed 72 characters')
    .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
    .regex(/[a-z]/, 'Password must include at least one lowercase letter')
    .regex(/[0-9]/, 'Password must include at least one number'),
});

export const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email address is required' })
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address'),
  password: z
    .string({ required_error: 'Password is required' })
    .min(1, 'Password is required')
    .max(72, 'Password cannot exceed 72 characters'),
});