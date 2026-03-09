import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import db from '../../config/database';
import redis from '../../config/redis';
import { env } from '../../config/env';
import { User, UserPublic, AuthTokens, JwtPayload } from '../../shared/types';

const SALT_ROUNDS = 12;
const REFRESH_PREFIX = 'refresh:';
const REFRESH_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 дней

// Убираем password_hash из объекта пользователя
function toPublic(user: User): UserPublic {
  const { password_hash, ...publicUser } = user;
  return publicUser;
}

// Генерация пары JWT токенов
function generateTokens(payload: JwtPayload): AuthTokens {
  const accessOpts: SignOptions = { expiresIn: 900 };       // 15 минут
  const refreshOpts: SignOptions = { expiresIn: 2592000 };  // 30 дней

  const accessToken = jwt.sign(
    { userId: payload.userId, email: payload.email },
    env.JWT_ACCESS_SECRET,
    accessOpts
  );
  const refreshToken = jwt.sign(
    { userId: payload.userId, email: payload.email },
    env.JWT_REFRESH_SECRET,
    refreshOpts
  );
  return { accessToken, refreshToken };
}

// Сохранение refresh token в Redis
async function storeRefreshToken(userId: number, token: string): Promise<void> {
  await redis.set(`${REFRESH_PREFIX}${token}`, String(userId), 'EX', REFRESH_TTL_SECONDS);
}

// Удаление refresh token из Redis
async function removeRefreshToken(token: string): Promise<void> {
  await redis.del(`${REFRESH_PREFIX}${token}`);
}

// Регистрация нового пользователя
export async function register(
  email: string,
  password: string,
  name?: string
): Promise<{ user: UserPublic; tokens: AuthTokens }> {
  const [existing] = await db.execute<RowDataPacket[]>(
    'SELECT id FROM users WHERE email = ?',
    [email]
  );
  if (existing.length > 0) {
    throw new AppError('Пользователь с таким email уже существует', 409);
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const [result] = await db.execute<ResultSetHeader>(
    'INSERT INTO users (email, password_hash, name) VALUES (?, ?, ?)',
    [email, passwordHash, name || 'User']
  );

  const [rows] = await db.execute<RowDataPacket[]>(
    'SELECT * FROM users WHERE id = ?',
    [result.insertId]
  );
  const user = rows[0] as User;

  const tokens = generateTokens({ userId: user.id, email: user.email });
  await storeRefreshToken(user.id, tokens.refreshToken);

  return { user: toPublic(user), tokens };
}

// Вход по email и паролю
export async function login(
  email: string,
  password: string
): Promise<{ user: UserPublic; tokens: AuthTokens }> {
  const [rows] = await db.execute<RowDataPacket[]>(
    'SELECT * FROM users WHERE email = ?',
    [email]
  );

  if (rows.length === 0) {
    throw new AppError('Неверный email или пароль', 401);
  }

  const user = rows[0] as User;
  const isMatch = await bcrypt.compare(password, user.password_hash);

  if (!isMatch) {
    throw new AppError('Неверный email или пароль', 401);
  }

  const tokens = generateTokens({ userId: user.id, email: user.email });
  await storeRefreshToken(user.id, tokens.refreshToken);

  return { user: toPublic(user), tokens };
}

// Обновление access token через refresh token
export async function refresh(refreshToken: string): Promise<AuthTokens> {
  let payload: JwtPayload;
  try {
    payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as JwtPayload;
  } catch {
    throw new AppError('Невалидный refresh token', 401);
  }

  const stored = await redis.get(`${REFRESH_PREFIX}${refreshToken}`);
  if (!stored) {
    throw new AppError('Refresh token не найден или истёк', 401);
  }

  await removeRefreshToken(refreshToken);

  const newTokens = generateTokens({ userId: payload.userId, email: payload.email });
  await storeRefreshToken(payload.userId, newTokens.refreshToken);

  return newTokens;
}

// Выход — удаление refresh token
export async function logout(refreshToken: string): Promise<void> {
  await removeRefreshToken(refreshToken);
}

// Получение пользователя по ID
export async function getUserById(userId: number): Promise<UserPublic> {
  const [rows] = await db.execute<RowDataPacket[]>(
    'SELECT * FROM users WHERE id = ?',
    [userId]
  );

  if (rows.length === 0) {
    throw new AppError('Пользователь не найден', 404);
  }

  return toPublic(rows[0] as User);
}

// Верификация access token
export function verifyAccessToken(token: string): JwtPayload {
  try {
    return jwt.verify(token, env.JWT_ACCESS_SECRET) as JwtPayload;
  } catch {
    throw new AppError('Невалидный или просроченный токен', 401);
  }
}

// Класс ошибки приложения с HTTP статусом
export class AppError extends Error {
  constructor(message: string, public statusCode: number) {
    super(message);
    this.name = 'AppError';
  }
}
