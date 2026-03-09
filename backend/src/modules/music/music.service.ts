import { RowDataPacket, ResultSetHeader } from 'mysql2';
import db from '../../config/database';
import minioClient from '../../config/minio';
import { env } from '../../config/env';
import { MusicTrack, MusicSession } from '../../shared/types';
import { AppError } from '../auth/auth.service';
import { Readable } from 'stream';

// Получить couple_id пользователя
async function getCoupleId(userId: number): Promise<number> {
  const [rows] = await db.execute<RowDataPacket[]>(
    `SELECT id FROM couples
     WHERE (user1_id = ? OR user2_id = ?) AND status = 'active'
     LIMIT 1`,
    [userId, userId]
  );
  if (rows.length === 0) {
    throw new AppError('У тебя нет активной пары', 403);
  }
  return rows[0].id;
}

// Загрузка трека в MinIO + запись в БД
export async function uploadTrack(
  userId: number,
  file: { buffer: Buffer; originalname: string; mimetype: string; size: number },
  title: string,
  artist: string
): Promise<MusicTrack> {
  const coupleId = await getCoupleId(userId);

  const fileKey = `tracks/${coupleId}/${Date.now()}_${file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`;

  const stream = Readable.from(file.buffer);
  await minioClient.putObject(env.MINIO_BUCKET, fileKey, stream, file.size, {
    'Content-Type': file.mimetype,
  });

  const [result] = await db.execute<ResultSetHeader>(
    `INSERT INTO music_tracks (couple_id, uploaded_by, title, artist, file_key, file_size, mime_type)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [coupleId, userId, title, artist, fileKey, file.size, file.mimetype]
  );

  const [rows] = await db.execute<RowDataPacket[]>(
    'SELECT * FROM music_tracks WHERE id = ?',
    [result.insertId]
  );

  return rows[0] as MusicTrack;
}

// Список треков пары
export async function getTracks(userId: number): Promise<MusicTrack[]> {
  const coupleId = await getCoupleId(userId);

  const [rows] = await db.execute<RowDataPacket[]>(
    'SELECT * FROM music_tracks WHERE couple_id = ? ORDER BY created_at DESC',
    [coupleId]
  );

  return rows as MusicTrack[];
}

// Удаление трека
export async function deleteTrack(userId: number, trackId: number): Promise<void> {
  const coupleId = await getCoupleId(userId);

  const [rows] = await db.execute<RowDataPacket[]>(
    'SELECT * FROM music_tracks WHERE id = ? AND couple_id = ?',
    [trackId, coupleId]
  );

  if (rows.length === 0) {
    throw new AppError('Трек не найден', 404);
  }

  const track = rows[0] as MusicTrack;

  try {
    await minioClient.removeObject(env.MINIO_BUCKET, track.file_key);
  } catch {
    // Файл мог быть уже удалён
  }

  await db.execute('DELETE FROM music_tracks WHERE id = ?', [trackId]);
}

// Presigned URL для стриминга
export async function getStreamUrl(userId: number, trackId: number): Promise<string> {
  const coupleId = await getCoupleId(userId);

  const [rows] = await db.execute<RowDataPacket[]>(
    'SELECT file_key FROM music_tracks WHERE id = ? AND couple_id = ?',
    [trackId, coupleId]
  );

  if (rows.length === 0) {
    throw new AppError('Трек не найден', 404);
  }

  const url = await minioClient.presignedGetObject(env.MINIO_BUCKET, rows[0].file_key, 3600);
  return url;
}

// Создать сессию воспроизведения
export async function createSession(userId: number, trackId: number): Promise<MusicSession> {
  const coupleId = await getCoupleId(userId);

  const [trackRows] = await db.execute<RowDataPacket[]>(
    'SELECT id, title, artist FROM music_tracks WHERE id = ? AND couple_id = ?',
    [trackId, coupleId]
  );

  if (trackRows.length === 0) {
    throw new AppError('Трек не найден', 404);
  }

  const track = trackRows[0];
  const songJson = JSON.stringify({ trackId: track.id, title: track.title, artist: track.artist });

  const [result] = await db.execute<ResultSetHeader>(
    `INSERT INTO music_sessions (couple_id, initiator_id, status, current_song, \`current_time\`, last_sync_at)
     VALUES (?, ?, 'playing', ?, 0, NOW())`,
    [coupleId, userId, songJson]
  );

  const [rows] = await db.execute<RowDataPacket[]>(
    'SELECT * FROM music_sessions WHERE id = ?',
    [result.insertId]
  );

  return rows[0] as MusicSession;
}

// Обновить сессию (пауза/play/seek)
export async function updateSession(
  userId: number,
  sessionId: number,
  status: string,
  currentTime: number
): Promise<MusicSession> {
  const coupleId = await getCoupleId(userId);

  const [existing] = await db.execute<RowDataPacket[]>(
    'SELECT id FROM music_sessions WHERE id = ? AND couple_id = ?',
    [sessionId, coupleId]
  );

  if (existing.length === 0) {
    throw new AppError('Сессия не найдена', 404);
  }

  await db.execute(
    'UPDATE music_sessions SET status = ?, `current_time` = ?, last_sync_at = NOW() WHERE id = ?',
    [status, currentTime, sessionId]
  );

  const [rows] = await db.execute<RowDataPacket[]>(
    'SELECT * FROM music_sessions WHERE id = ?',
    [sessionId]
  );

  return rows[0] as MusicSession;
}
