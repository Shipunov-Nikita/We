import { Request, Response, NextFunction } from 'express';
import * as authService from './auth.service';
import { registerSchema, loginSchema, refreshSchema } from './auth.validation';
import { sendSuccess, sendError } from '../../shared/utils/response';

// Регистрация
export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, parsed.error.errors[0].message, 400);
      return;
    }

    const { email, password, name } = parsed.data;
    const result = await authService.register(email, password, name);

    sendSuccess(res, {
      user: result.user,
      accessToken: result.tokens.accessToken,
      refreshToken: result.tokens.refreshToken,
    }, 201);
  } catch (err) {
    if (err instanceof authService.AppError) {
      sendError(res, err.message, err.statusCode);
      return;
    }
    next(err);
  }
}

// Логин
export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, parsed.error.errors[0].message, 400);
      return;
    }

    const { email, password } = parsed.data;
    const result = await authService.login(email, password);

    sendSuccess(res, {
      user: result.user,
      accessToken: result.tokens.accessToken,
      refreshToken: result.tokens.refreshToken,
    });
  } catch (err) {
    if (err instanceof authService.AppError) {
      sendError(res, err.message, err.statusCode);
      return;
    }
    next(err);
  }
}

// Текущий пользователь
export async function me(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      sendError(res, 'Токен не предоставлен', 401);
      return;
    }

    const token = authHeader.split(' ')[1];
    const payload = authService.verifyAccessToken(token);
    const user = await authService.getUserById(payload.userId);

    sendSuccess(res, user);
  } catch (err) {
    if (err instanceof authService.AppError) {
      sendError(res, err.message, err.statusCode);
      return;
    }
    next(err);
  }
}

// Обновление токенов
export async function refreshTokens(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = refreshSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, parsed.error.errors[0].message, 400);
      return;
    }

    const tokens = await authService.refresh(parsed.data.refreshToken);

    sendSuccess(res, {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    });
  } catch (err) {
    if (err instanceof authService.AppError) {
      sendError(res, err.message, err.statusCode);
      return;
    }
    next(err);
  }
}

// Выход
export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = refreshSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, parsed.error.errors[0].message, 400);
      return;
    }

    await authService.logout(parsed.data.refreshToken);
    sendSuccess(res, null, 200, 'Выход выполнен');
  } catch (err) {
    next(err);
  }
}
