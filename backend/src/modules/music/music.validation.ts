import { z } from 'zod';

export const uploadTrackSchema = z.object({
  title: z.string().min(1, 'Название обязательно').max(255),
  artist: z.string().max(255).default(''),
});

export const createSessionSchema = z.object({
  trackId: z.coerce.number().int().positive('trackId обязателен'),
});

export const updateSessionSchema = z.object({
  status: z.enum(['playing', 'paused', 'idle']),
  currentTime: z.coerce.number().int().min(0).default(0),
});
