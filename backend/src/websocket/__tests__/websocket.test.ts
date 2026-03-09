import { createServer, Server as HttpServer } from 'http';
import { io as ioClient, Socket as ClientSocket } from 'socket.io-client';
import { Server } from 'socket.io';
import jwt, { SignOptions } from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { ResultSetHeader } from 'mysql2';
import app from '../../app';
import db from '../../config/database';
import redis from '../../config/redis';
import { env } from '../../config/env';
import { initSocketServer } from '../index';

let httpServer: HttpServer;
let ioServer: Server;
let port: number;

let user1Id: number;
let user2Id: number;
let coupleId: number;
let token1: string;
let token2: string;

function makeToken(userId: number, email: string): string {
  const opts: SignOptions = { expiresIn: 900 };
  return jwt.sign({ userId, email }, env.JWT_ACCESS_SECRET, opts);
}

function connectClient(token: string): ClientSocket {
  return ioClient(`http://localhost:${port}`, {
    auth: { token },
    transports: ['websocket'],
    forceNew: true,
  });
}

beforeAll(async () => {
  httpServer = createServer(app);
  ioServer = initSocketServer(httpServer);
  await new Promise<void>((resolve) => {
    httpServer.listen(0, () => {
      const addr = httpServer.address();
      port = (addr as any).port;
      resolve();
    });
  });
});

afterAll(async () => {
  ioServer.close();
  httpServer.close();
  await db.end();
  redis.disconnect();
});

beforeEach(async () => {
  await db.execute('DELETE FROM music_sessions');
  await db.execute('DELETE FROM music_tracks');
  await db.execute('DELETE FROM couples');
  await db.execute('DELETE FROM users');

  const hash = await bcrypt.hash('Password123!', 4);
  const [r1] = await db.execute<ResultSetHeader>(
    'INSERT INTO users (email, password_hash, name) VALUES (?, ?, ?)',
    ['ws1@test.com', hash, 'WS Тест1']
  );
  user1Id = r1.insertId;

  const [r2] = await db.execute<ResultSetHeader>(
    'INSERT INTO users (email, password_hash, name) VALUES (?, ?, ?)',
    ['ws2@test.com', hash, 'WS Тест2']
  );
  user2Id = r2.insertId;

  const [r3] = await db.execute<ResultSetHeader>(
    'INSERT INTO couples (user1_id, user2_id, status) VALUES (?, ?, ?)',
    [user1Id, user2Id, 'active']
  );
  coupleId = r3.insertId;

  token1 = makeToken(user1Id, 'ws1@test.com');
  token2 = makeToken(user2Id, 'ws2@test.com');
});

// ============ ПОДКЛЮЧЕНИЕ ============

describe('WebSocket подключение', () => {
  it('подключается с валидным токеном', (done) => {
    const client = connectClient(token1);
    client.on('connect', () => {
      expect(client.connected).toBe(true);
      client.disconnect();
      done();
    });
  });

  it('отклоняет подключение без токена', (done) => {
    const client = ioClient(`http://localhost:${port}`, {
      transports: ['websocket'],
      forceNew: true,
    });
    client.on('connect_error', (err) => {
      expect(err.message).toContain('Токен не предоставлен');
      client.disconnect();
      done();
    });
  });

  it('отклоняет подключение с невалидным токеном', (done) => {
    const client = connectClient('invalid-token-123');
    client.on('connect_error', (err) => {
      expect(err.message).toContain('Невалидный токен');
      client.disconnect();
      done();
    });
  });
});

// ============ КОМНАТА ПАРЫ ============

describe('WebSocket комната пары', () => {
  it('партнёр получает partner:online при подключении', (done) => {
    const client1 = connectClient(token1);
    client1.on('connect', () => {
      const client2 = connectClient(token2);
      client1.on('partner:online', (data) => {
        expect(data.userId).toBe(user2Id);
        client1.disconnect();
        client2.disconnect();
        done();
      });
    });
  });

  it('партнёр получает partner:offline при отключении', (done) => {
    const client1 = connectClient(token1);
    const client2 = connectClient(token2);
    let bothConnected = 0;

    function onConnect() {
      bothConnected++;
      if (bothConnected === 2) {
        client1.on('partner:offline', (data) => {
          expect(data.userId).toBe(user2Id);
          client1.disconnect();
          done();
        });
        client2.disconnect();
      }
    }

    client1.on('connect', onConnect);
    client2.on('connect', onConnect);
  });
});

// ============ МУЗЫКА: СИНХРОНИЗАЦИЯ ============

describe('WebSocket музыка', () => {
  it('music:play — партнёр получает событие воспроизведения', (done) => {
    const client1 = connectClient(token1);
    const client2 = connectClient(token2);
    let bothConnected = 0;

    function onConnect() {
      bothConnected++;
      if (bothConnected === 2) {
        client2.on('music:play', (data) => {
          expect(data.trackId).toBe(42);
          expect(data.title).toBe('Test Song');
          expect(data.initiatorId).toBe(user1Id);
          client1.disconnect();
          client2.disconnect();
          done();
        });

        client1.emit('music:play', {
          trackId: 42,
          title: 'Test Song',
          artist: 'Test Artist',
          streamUrl: 'http://example.com/track.mp3',
          currentTime: 0,
        });
      }
    }

    client1.on('connect', onConnect);
    client2.on('connect', onConnect);
  });

  it('music:pause — партнёр получает паузу', (done) => {
    const client1 = connectClient(token1);
    const client2 = connectClient(token2);
    let bothConnected = 0;

    function onConnect() {
      bothConnected++;
      if (bothConnected === 2) {
        client2.on('music:pause', (data) => {
          expect(data.currentTime).toBe(30);
          expect(data.initiatorId).toBe(user1Id);
          client1.disconnect();
          client2.disconnect();
          done();
        });

        client1.emit('music:pause', { currentTime: 30 });
      }
    }

    client1.on('connect', onConnect);
    client2.on('connect', onConnect);
  });

  it('music:seek — партнёр получает перемотку', (done) => {
    const client1 = connectClient(token1);
    const client2 = connectClient(token2);
    let bothConnected = 0;

    function onConnect() {
      bothConnected++;
      if (bothConnected === 2) {
        client2.on('music:seek', (data) => {
          expect(data.currentTime).toBe(120);
          expect(data.initiatorId).toBe(user1Id);
          client1.disconnect();
          client2.disconnect();
          done();
        });

        client1.emit('music:seek', { currentTime: 120 });
      }
    }

    client1.on('connect', onConnect);
    client2.on('connect', onConnect);
  });

  it('music:resume — партнёр получает возобновление', (done) => {
    const client1 = connectClient(token1);
    const client2 = connectClient(token2);
    let bothConnected = 0;

    function onConnect() {
      bothConnected++;
      if (bothConnected === 2) {
        client2.on('music:resume', (data) => {
          expect(data.currentTime).toBe(55);
          expect(data.initiatorId).toBe(user1Id);
          client1.disconnect();
          client2.disconnect();
          done();
        });

        client1.emit('music:resume', { currentTime: 55 });
      }
    }

    client1.on('connect', onConnect);
    client2.on('connect', onConnect);
  });

  it('music:sync — партнёр получает синхронизацию позиции', (done) => {
    const client1 = connectClient(token1);
    const client2 = connectClient(token2);
    let bothConnected = 0;

    function onConnect() {
      bothConnected++;
      if (bothConnected === 2) {
        client2.on('music:sync', (data) => {
          expect(data.currentTime).toBe(90);
          expect(data.status).toBe('playing');
          expect(data.initiatorId).toBe(user1Id);
          client1.disconnect();
          client2.disconnect();
          done();
        });

        client1.emit('music:sync', { currentTime: 90, status: 'playing' });
      }
    }

    client1.on('connect', onConnect);
    client2.on('connect', onConnect);
  });

  it('отправитель НЕ получает своё собственное событие', (done) => {
    const client1 = connectClient(token1);
    const client2 = connectClient(token2);
    let bothConnected = 0;

    function onConnect() {
      bothConnected++;
      if (bothConnected === 2) {
        let selfReceived = false;

        client1.on('music:play', () => {
          selfReceived = true;
        });

        client2.on('music:play', () => {
          setTimeout(() => {
            expect(selfReceived).toBe(false);
            client1.disconnect();
            client2.disconnect();
            done();
          }, 100);
        });

        client1.emit('music:play', {
          trackId: 1,
          title: 'X',
          artist: 'Y',
          streamUrl: 'http://x.com',
          currentTime: 0,
        });
      }
    }

    client1.on('connect', onConnect);
    client2.on('connect', onConnect);
  });
});
