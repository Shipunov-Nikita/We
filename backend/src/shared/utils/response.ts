// =============================================================================
// Стандартные функции для формирования ответов API
// =============================================================================
// Зачем: чтобы ВСЕ ответы API имели одинаковый формат.
// Клиент (React Native) всегда знает: ответ имеет поле success, data или error.
// Не нужно гадать "тут массив? объект? строка?"
//
// Формат:
//   Успех:  { success: true, data: {...}, message: "OK" }
//   Ошибка: { success: false, error: "что пошло не так" }
// =============================================================================

import { Response } from 'express';
import { ApiResponse } from '../types';

export function sendSuccess<T>(res: Response, data: T, statusCode = 200, message?: string): void {
  const response: ApiResponse<T> = {
    success: true,
    data,
    message,
  };
  res.status(statusCode).json(response);
}

export function sendError(res: Response, error: string, statusCode = 400): void {
  const response: ApiResponse = {
    success: false,
    error,
  };
  res.status(statusCode).json(response);
}
