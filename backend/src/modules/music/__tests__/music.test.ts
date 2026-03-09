import request from 'supertest';
import app from '../../../app';
import db from '../../../config/database';
import redis from '../../../config/redis';
import { ResultSetHeader } from 'mysql2';
import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../../../config/env';
import path from 'path';

let accessToken: string;
let userId: number;
let coupleId: number;

async function createTestUserAndCouple() {
  const hash = await bcrypt.hash('Password123!', 4);

  const [r1] = await db.execute<ResultSetHeader>(
    'INSERT INTO users (email, password_hash, name) VALUES (?, ?, ?)',
    ['music1@test.com', hash, 'Тест1']
  );
  userId = r1.insertId;

  const [r2] = await db.execute<ResultSetHeader>(
    'INSERT INTO users (email, password_hash, name) VALUES (?, ?, ?)',
    ['music2@test.com', hash, 'Тест2']
  );
  const user2Id = r2.insertId;

  const [r3] = await db.execute<ResultSetHeader>(
    'INSERT INTO couples (user1_id, user2_id, status) VALUES (?, ?, ?)',
    [userId, user2Id, 'active']
  );
  coupleId = r3.insertId;

  const opts: SignOptions = { expiresIn: 900 };
  accessToken = jwt.sign(
    { userId, email: 'music1@test.com' },
    env.JWT_ACCESS_SECRET,
    opts
  );
}

afterAll(async () => {
  await db.end();
  redis.disconnect();
});

beforeEach(async () => {
  await db.execute('DELETE FROM music_tracks');
  await db.execute('DELETE FROM music_sessions');
  await db.execute('DELETE FROM couples');
  await db.execute('DELETE FROM users');
  await createTestUserAndCouple();
});

// ============ ЗАГРУЗКА ТРЕКА ============

describe('POST /api/music/tracks', () => {
  it('201 — успешная загрузка трека', async () => {
    const testFile = path.join(__dirname, 'test.mp3');
    const fs = require('fs');
    if (!fs.existsSync(testFile)) {
      fs.writeFileSync(testFile, Buffer.alloc(1024, 0));
    }

    const res = await request(app)
      .post('/api/music/tracks')
      .set('Authorization', `Bearer ${accessToken}`)
      .field('title', 'Тестовая песня')
      .field('artist', 'Тест Артист')
      .attach('file', testFile);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.track.title).toBe('Тестовая песня');
    expect(res.body.data.track.artist).toBe('Тест Артист');
    expect(res.body.data.track.couple_id).toBe(coupleId);

    fs.unlinkSync(testFile);
  });

  it('401 — без авторизации', async () => {
    const res = await request(app)
      .post('/api/music/tracks')
      .field('title', 'Песня');

    expect(res.status).toBe(401);
  });

  it('400 — без файла', async () => {
    const res = await request(app)
      .post('/api/music/tracks')
      .set('Authorization', `Bearer ${accessToken}`)
      .field('title', 'Песня');

    expect(res.status).toBe(400);
  });

  it('400 — без названия', async () => {
    const testFile = path.join(__dirname, 'test.mp3');
    const fs = require('fs');
    if (!fs.existsSync(testFile)) {
      fs.writeFileSync(testFile, Buffer.alloc(1024, 0));
    }

    const res = await request(app)
      .post('/api/music/tracks')
      .set('Authorization', `Bearer ${accessToken}`)
      .attach('file', testFile);

    expect(res.status).toBe(400);
    fs.unlinkSync(testFile);
  });
});

// ============ СПИСОК ТРЕКОВ ============

describe('GET /api/music/tracks', () => {
  it('200 — список треков пары', async () => {
    await db.execute(
      'INSERT INTO music_tracks (couple_id, uploaded_by, title, artist, file_key, file_size) VALUES (?, ?, ?, ?, ?, ?)',
      [coupleId, userId, 'Song 1', 'Artist 1', 'tracks/test1.mp3', 1024]
    );
    await db.execute(
      'INSERT INTO music_tracks (couple_id, uploaded_by, title, artist, file_key, file_size) VALUES (?, ?, ?, ?, ?, ?)',
      [coupleId, userId, 'Song 2', 'Artist 2', 'tracks/test2.mp3', 2048]
    );

    const res = await request(app)
      .get('/api/music/tracks')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.tracks).toHaveLength(2);
  });

  it('200 — пустой список если нет треков', async () => {
    const res = await request(app)
      .get('/api/music/tracks')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.tracks).toHaveLength(0);
  });

  it('401 — без авторизации', async () => {
    const res = await request(app).get('/api/music/tracks');
    expect(res.status).toBe(401);
  });
});

// ============ УДАЛЕНИЕ ТРЕКА ============

describe('DELETE /api/music/tracks/:id', () => {
  it('200 — успешное удаление своего трека', async () => {
    const [r] = await db.execute<ResultSetHeader>(
      'INSERT INTO music_tracks (couple_id, uploaded_by, title, artist, file_key, file_size) VALUES (?, ?, ?, ?, ?, ?)',
      [coupleId, userId, 'Delete me', 'Artist', 'tracks/delete.mp3', 512]
    );

    const res = await request(app)
      .delete(`/api/music/tracks/${r.insertId}`)
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('404 — трек не найден', async () => {
    const res = await request(app)
      .delete('/api/music/tracks/99999')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(404);
  });
});

// ============ СТРИМ ТРЕКА ============

describe('GET /api/music/tracks/:id/stream', () => {
  it('200 — получить presigned URL', async () => {
    const [r] = await db.execute<ResultSetHeader>(
      'INSERT INTO music_tracks (couple_id, uploaded_by, title, artist, file_key, file_size) VALUES (?, ?, ?, ?, ?, ?)',
      [coupleId, userId, 'Stream me', 'Artist', 'tracks/stream.mp3', 1024]
    );

    const res = await request(app)
      .get(`/api/music/tracks/${r.insertId}/stream`)
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.url).toBeDefined();
  });

  it('404 — трек не найден', async () => {
    const res = await request(app)
      .get('/api/music/tracks/99999/stream')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(404);
  });
});

// ============ СЕССИЯ ВОСПРОИЗВЕДЕНИЯ ============

describe('POST /api/music/sessions', () => {
  it('201 — создать сессию', async () => {
    const [r] = await db.execute<ResultSetHeader>(
      'INSERT INTO music_tracks (couple_id, uploaded_by, title, artist, file_key, file_size) VALUES (?, ?, ?, ?, ?, ?)',
      [coupleId, userId, 'Play me', 'Artist', 'tracks/play.mp3', 1024]
    );

    const res = await request(app)
      .post('/api/music/sessions')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ trackId: r.insertId });

    expect(res.status).toBe(201);
    expect(res.body.data.session.status).toBe('playing');
    expect(res.body.data.session.couple_id).toBe(coupleId);
  });
});

describe('PUT /api/music/sessions/:id', () => {
  it('200 — пауза сессии', async () => {
    const [r] = await db.execute<ResultSetHeader>(
      `INSERT INTO music_sessions (couple_id, initiator_id, status, current_song, \`current_time\`)
       VALUES (?, ?, 'playing', '{"trackId":1}', 30)`,
      [coupleId, userId]
    );

    const res = await request(app)
      .put(`/api/music/sessions/${r.insertId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ status: 'paused', currentTime: 45 });

    expect(res.status).toBe(200);
    expect(res.body.data.session.status).toBe('paused');
  });
});
