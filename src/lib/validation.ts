import { z } from 'zod';
import { VALIDATION } from '@/lib/constants';

export const emailSchema = z
  .string()
  .trim()
  .email('Invalid email address')
  .toLowerCase();

export const passwordSchema = z
  .string()
  .min(
    VALIDATION.PASSWORD_MIN_LENGTH,
    `Password must be at least ${VALIDATION.PASSWORD_MIN_LENGTH} characters`
  )
  .regex(
    VALIDATION.PASSWORD_REGEX,
    'Password must contain uppercase, lowercase, number, and special character'
  );

export const fullNameSchema = z
  .string()
  .trim()
  .min(2, 'Name must be at least 2 characters')
  .max(100, 'Name must be 100 characters or fewer');

export const userSchema = z.object({
  email: emailSchema,
  full_name: fullNameSchema,
  password: passwordSchema,
  role: z.enum(['ADMIN', 'CLIENT']).optional(),
});

export const registerSchema = z
  .object({
    email: emailSchema,
    full_name: fullNameSchema,
    password: passwordSchema,
  })
  .strict();

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(10),
});

export type UserInput = z.infer<typeof userSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type PaginationInput = z.infer<typeof paginationSchema>;
