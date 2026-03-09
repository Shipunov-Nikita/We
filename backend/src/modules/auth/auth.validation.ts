import { z } from 'zod';

export const registerSchema = z.object({
  email: z.string().email('Невалидный email'),
  password: z.string().min(8, 'Пароль минимум 8 символов'),
  name: z.string().min(1).max(100).optional(),
});

export const loginSchema = z.object({
  email: z.string().email('Невалидный email'),
  password: z.string().min(1, 'Пароль обязателен'),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'refreshToken обязателен'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshInput = z.infer<typeof refreshSchema>;
