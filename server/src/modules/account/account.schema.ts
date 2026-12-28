import { z } from 'zod';

export const accountZodSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(20, 'Username must be at most 20 characters'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters'),
  email: z
    .email('Invalid email address')
    .trim()
    .toLowerCase(),
  isVerified: z.boolean().default(false),
});

export type IUser = z.infer<typeof accountZodSchema>;