// =============================================================================
// Middleware для обработки ошибок
// =============================================================================
// Зачем: если где-то в коде произойдет необработанная ошибка, Express передаст
// её сюда. Без этого middleware Express отправит HTML-страницу с ошибкой,
// что бесполезно для мобильного приложения (ему нужен JSON).
//
// Как работает: Express определяет error middleware по 4 параметрам (err, req, res, next).
// Если в обычном middleware или route handler выбросить ошибку или вызвать
// next(error), Express передаст управление сюда.
// =============================================================================

import { Request, Response, NextFunction } from 'express';
import { env } from '../../config/env';

export function errorMiddleware(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  console.error('Unhandled error:', err.message);

  // В development показываем стек ошибки для отладки
  // В production — только сообщение (стек может содержать пути файлов и т.д.)
  const isDev = env.NODE_ENV === 'development';

  res.status(500).json({
    success: false,
    error: 'Internal server error',
    ...(isDev && { details: err.message, stack: err.stack }),
  });
}
