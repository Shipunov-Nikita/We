import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken, AppError } from '../../modules/auth/auth.service';

export interface AuthRequest extends Request {
  userId?: number;
  userEmail?: string;
}

// Middleware для защиты роутов — проверяет JWT из заголовка Authorization
export function authMiddleware(req: AuthRequest, res: Response, next: NextFunction): void {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw new AppError('Токен не предоставлен', 401);
    }

    const token = header.slice(7);
    const payload = verifyAccessToken(token);

    req.userId = payload.userId;
    req.userEmail = payload.email;
    next();
  } catch (err) {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({ success: false, error: err.message });
    } else {
      next(err);
    }
  }
}
