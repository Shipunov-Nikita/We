import { z } from 'zod';

export const acceptInviteSchema = z.object({
  inviteCode: z.string().min(1, 'Код приглашения обязателен'),
});
