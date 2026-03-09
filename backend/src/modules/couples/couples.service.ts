import crypto from 'crypto';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import db from '../../config/database';
import { AppError } from '../auth/auth.service';

// Генерация инвайт-кода
function generateInviteCode(): string {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

// Проверка есть ли активная пара или pending приглашение
async function getActiveCouple(userId: number): Promise<RowDataPacket | null> {
  const [rows] = await db.execute<RowDataPacket[]>(
    `SELECT * FROM couples
     WHERE (user1_id = ? OR user2_id = ?) AND status IN ('active', 'pending')
     LIMIT 1`,
    [userId, userId]
  );
  return rows.length > 0 ? rows[0] : null;
}

// Создание приглашения
export async function createInvite(userId: number): Promise<{ inviteCode: string }> {
  const existing = await getActiveCouple(userId);
  if (existing) {
    throw new AppError('У тебя уже есть пара или ожидающее приглашение', 409);
  }

  const inviteCode = generateInviteCode();

  await db.execute<ResultSetHeader>(
    'INSERT INTO couples (user1_id, status, invite_code) VALUES (?, ?, ?)',
    [userId, 'pending', inviteCode]
  );

  return { inviteCode };
}

// Принятие приглашения по коду
export async function acceptInvite(
  userId: number,
  inviteCode: string
): Promise<{ couple: RowDataPacket }> {
  const [rows] = await db.execute<RowDataPacket[]>(
    `SELECT * FROM couples WHERE invite_code = ? AND status = 'pending' LIMIT 1`,
    [inviteCode]
  );

  if (rows.length === 0) {
    throw new AppError('Приглашение не найдено или уже использовано', 404);
  }

  const couple = rows[0];

  if (couple.user1_id === userId) {
    throw new AppError('Нельзя принять своё собственное приглашение', 409);
  }

  const existingCouple = await getActiveCouple(userId);
  if (existingCouple) {
    throw new AppError('У тебя уже есть активная пара', 409);
  }

  await db.execute(
    `UPDATE couples SET user2_id = ?, status = 'active', invite_code = NULL WHERE id = ?`,
    [userId, couple.id]
  );

  const [updated] = await db.execute<RowDataPacket[]>(
    'SELECT * FROM couples WHERE id = ?',
    [couple.id]
  );

  return { couple: updated[0] };
}

// Получение информации о паре
export async function getMyCouple(userId: number): Promise<{
  couple: RowDataPacket;
  partner: { id: number; name: string; email: string; avatar: string | null };
}> {
  const [rows] = await db.execute<RowDataPacket[]>(
    `SELECT * FROM couples
     WHERE (user1_id = ? OR user2_id = ?) AND status = 'active'
     LIMIT 1`,
    [userId, userId]
  );

  if (rows.length === 0) {
    throw new AppError('Пара не найдена', 404);
  }

  const couple = rows[0];
  const partnerId = couple.user1_id === userId ? couple.user2_id : couple.user1_id;

  const [partnerRows] = await db.execute<RowDataPacket[]>(
    'SELECT id, name, email, avatar FROM users WHERE id = ?',
    [partnerId]
  );

  return { couple, partner: partnerRows[0] as any };
}

// Разрыв пары
export async function breakCouple(userId: number): Promise<void> {
  const [rows] = await db.execute<RowDataPacket[]>(
    `SELECT * FROM couples
     WHERE (user1_id = ? OR user2_id = ?) AND status IN ('active', 'pending')
     LIMIT 1`,
    [userId, userId]
  );

  if (rows.length === 0) {
    throw new AppError('Пара не найдена', 404);
  }

  await db.execute(
    `UPDATE couples SET status = 'broken' WHERE id = ?`,
    [rows[0].id]
  );
}
