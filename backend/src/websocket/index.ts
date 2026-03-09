import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { JwtPayload } from '../shared/types';
import { RowDataPacket } from 'mysql2';
import db from '../config/database';

let io: Server;

// Получить couple_id пользователя
async function getUserCoupleId(userId: number): Promise<number | null> {
  const [rows] = await db.execute<RowDataPacket[]>(
    `SELECT id FROM couples
     WHERE (user1_id = ? OR user2_id = ?) AND status = 'active'
     LIMIT 1`,
    [userId, userId]
  );
  return rows.length > 0 ? rows[0].id : null;
}

// Инициализация Socket.IO сервера
export function initSocketServer(httpServer: HttpServer): Server {
  io = new Server(httpServer, {
    cors: { origin: '*' },
    path: '/socket.io',
  });

  // Аутентификация через JWT при подключении
  io.use(async (socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) {
      return next(new Error('Токен не предоставлен'));
    }
    try {
      const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as JwtPayload;
      socket.data.userId = payload.userId;
      socket.data.email = payload.email;

      const coupleId = await getUserCoupleId(payload.userId);
      socket.data.coupleId = coupleId;
      next();
    } catch {
      next(new Error('Невалидный токен'));
    }
  });

  io.on('connection', handleConnection);

  return io;
}

// Обработка подключения
function handleConnection(socket: Socket) {
  const { userId, coupleId } = socket.data;
  console.log(`WS подключен: userId=${userId}, coupleId=${coupleId}`);

  if (coupleId) {
    const room = `couple:${coupleId}`;
    socket.join(room);

    // Уведомить партнёра что пользователь онлайн
    socket.to(room).emit('partner:online', { userId });

    // === МУЗЫКА: СИНХРОНИЗАЦИЯ ===

    // Партнёр начал воспроизведение
    socket.on('music:play', (data: { trackId: number; title: string; artist: string; streamUrl: string; currentTime: number }) => {
      socket.to(room).emit('music:play', {
        ...data,
        initiatorId: userId,
      });
    });

    // Партнёр поставил на паузу
    socket.on('music:pause', (data: { currentTime: number }) => {
      socket.to(room).emit('music:pause', {
        currentTime: data.currentTime,
        initiatorId: userId,
      });
    });

    // Партнёр перемотал
    socket.on('music:seek', (data: { currentTime: number }) => {
      socket.to(room).emit('music:seek', {
        currentTime: data.currentTime,
        initiatorId: userId,
      });
    });

    // Партнёр возобновил воспроизведение
    socket.on('music:resume', (data: { currentTime: number }) => {
      socket.to(room).emit('music:resume', {
        currentTime: data.currentTime,
        initiatorId: userId,
      });
    });

    // Периодическая синхронизация позиции (каждые ~5 сек от активного плеера)
    socket.on('music:sync', (data: { currentTime: number; status: string }) => {
      socket.to(room).emit('music:sync', {
        ...data,
        initiatorId: userId,
      });
    });

    socket.on('disconnect', () => {
      socket.to(room).emit('partner:offline', { userId });
      console.log(`WS отключен: userId=${userId}`);
    });
  }
}

export function getIO(): Server {
  return io;
}
