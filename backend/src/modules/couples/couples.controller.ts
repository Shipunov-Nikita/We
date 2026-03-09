import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../shared/middleware/auth.middleware';
import * as couplesService from './couples.service';
import { acceptInviteSchema } from './couples.validation';
import { sendSuccess, sendError } from '../../shared/utils/response';
import { AppError } from '../auth/auth.service';

// Создание приглашения
export async function createInvite(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await couplesService.createInvite(req.userId!);
    sendSuccess(res, result, 201);
  } catch (err) {
    if (err instanceof AppError) {
      sendError(res, err.message, err.statusCode);
      return;
    }
    next(err);
  }
}

// Принятие приглашения
export async function acceptInvite(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = acceptInviteSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, parsed.error.errors[0].message, 400);
      return;
    }
    const result = await couplesService.acceptInvite(req.userId!, parsed.data.inviteCode);
    sendSuccess(res, result);
  } catch (err) {
    if (err instanceof AppError) {
      sendError(res, err.message, err.statusCode);
      return;
    }
    next(err);
  }
}

// Моя пара
export async function getMyCouple(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await couplesService.getMyCouple(req.userId!);
    sendSuccess(res, result);
  } catch (err) {
    if (err instanceof AppError) {
      sendError(res, err.message, err.statusCode);
      return;
    }
    next(err);
  }
}

// Разрыв пары
export async function breakCouple(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    await couplesService.breakCouple(req.userId!);
    sendSuccess(res, null);
  } catch (err) {
    if (err instanceof AppError) {
      sendError(res, err.message, err.statusCode);
      return;
    }
    next(err);
  }
}
