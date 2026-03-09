import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { ResultSetHeader } from 'mysql2';
import app from '../../../app';
import db from '../../../config/database';
import { env } from '../../../config/env';

let user1Token: string;
let user2Token: string;
let user1Id: number;
let user2Id: number;

function makeToken(userId: number, email: string): string {
  const opts: SignOptions = { expiresIn: 900 };
  return jwt.sign({ userId, email }, env.JWT_ACCESS_SECRET, opts);
}

beforeEach(async () => {
  await db.execute('DELETE FROM music_sessions');
  await db.execute('DELETE FROM music_tracks');
  await db.execute('DELETE FROM couples');
  await db.execute('DELETE FROM users');

  const hash = await bcrypt.hash('Password123!', 4);

  const [r1] = await db.execute<ResultSetHeader>(
    'INSERT INTO users (email, password_hash, name) VALUES (?, ?, ?)',
    ['user1@test.com', hash, 'Тест1']
  );
  user1Id = r1.insertId;

  const [r2] = await db.execute<ResultSetHeader>(
    'INSERT INTO users (email, password_hash, name) VALUES (?, ?, ?)',
    ['user2@test.com', hash, 'Тест2']
  );
  user2Id = r2.insertId;

  user1Token = makeToken(user1Id, 'user1@test.com');
  user2Token = makeToken(user2Id, 'user2@test.com');
});

afterAll(async () => {
  await db.end();
});

// ============ СОЗДАНИЕ ПРИГЛАШЕНИЯ ============

describe('POST /api/couples/invite', () => {
  it('201 — создаёт приглашение с кодом', async () => {
    const res = await request(app)
      .post('/api/couples/invite')
      .set('Authorization', `Bearer ${user1Token}`);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.inviteCode).toBeDefined();
    expect(typeof res.body.data.inviteCode).toBe('string');
    expect(res.body.data.inviteCode.length).toBeGreaterThanOrEqual(6);
  });

  it('401 — без токена', async () => {
    const res = await request(app).post('/api/couples/invite');
    expect(res.status).toBe(401);
  });

  it('409 — уже есть активная пара', async () => {
    await db.execute(
      'INSERT INTO couples (user1_id, user2_id, status) VALUES (?, ?, ?)',
      [user1Id, user2Id, 'active']
    );

    const res = await request(app)
      .post('/api/couples/invite')
      .set('Authorization', `Bearer ${user1Token}`);

    expect(res.status).toBe(409);
    expect(res.body.error).toContain('уже');
  });
});

// ============ ПРИНЯТИЕ ПРИГЛАШЕНИЯ ============

describe('POST /api/couples/accept', () => {
  let inviteCode: string;

  beforeEach(async () => {
    const res = await request(app)
      .post('/api/couples/invite')
      .set('Authorization', `Bearer ${user1Token}`);
    inviteCode = res.body.data.inviteCode;
  });

  it('200 — принятие приглашения, пара активна', async () => {
    const res = await request(app)
      .post('/api/couples/accept')
      .set('Authorization', `Bearer ${user2Token}`)
      .send({ inviteCode });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.couple.status).toBe('active');
    expect(res.body.data.couple.user1_id).toBe(user1Id);
    expect(res.body.data.couple.user2_id).toBe(user2Id);
  });

  it('400 — невалидный код', async () => {
    const res = await request(app)
      .post('/api/couples/accept')
      .set('Authorization', `Bearer ${user2Token}`)
      .send({ inviteCode: 'WRONGCODE' });

    expect(res.status).toBe(404);
  });

  it('409 — нельзя принять своё приглашение', async () => {
    const res = await request(app)
      .post('/api/couples/accept')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ inviteCode });

    expect(res.status).toBe(409);
  });

  it('409 — user2 уже в паре', async () => {
    const hash = await bcrypt.hash('Password123!', 4);
    const [r3] = await db.execute<ResultSetHeader>(
      'INSERT INTO users (email, password_hash, name) VALUES (?, ?, ?)',
      ['user3@test.com', hash, 'Тест3']
    );
    await db.execute(
      'INSERT INTO couples (user1_id, user2_id, status) VALUES (?, ?, ?)',
      [user2Id, r3.insertId, 'active']
    );

    const res = await request(app)
      .post('/api/couples/accept')
      .set('Authorization', `Bearer ${user2Token}`)
      .send({ inviteCode });

    expect(res.status).toBe(409);
  });

  it('401 — без токена', async () => {
    const res = await request(app)
      .post('/api/couples/accept')
      .send({ inviteCode });
    expect(res.status).toBe(401);
  });
});

// ============ ИНФОРМАЦИЯ О ПАРЕ ============

describe('GET /api/couples/me', () => {
  it('200 — возвращает информацию о паре', async () => {
    await db.execute(
      'INSERT INTO couples (user1_id, user2_id, status) VALUES (?, ?, ?)',
      [user1Id, user2Id, 'active']
    );

    const res = await request(app)
      .get('/api/couples/me')
      .set('Authorization', `Bearer ${user1Token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.couple).toBeDefined();
    expect(res.body.data.partner).toBeDefined();
    expect(res.body.data.partner.name).toBe('Тест2');
  });

  it('404 — нет пары', async () => {
    const res = await request(app)
      .get('/api/couples/me')
      .set('Authorization', `Bearer ${user1Token}`);

    expect(res.status).toBe(404);
  });

  it('401 — без токена', async () => {
    const res = await request(app).get('/api/couples/me');
    expect(res.status).toBe(401);
  });
});

// ============ ОТМЕНА / УДАЛЕНИЕ ============

describe('DELETE /api/couples/me', () => {
  it('200 — разрыв пары', async () => {
    await db.execute(
      'INSERT INTO couples (user1_id, user2_id, status) VALUES (?, ?, ?)',
      [user1Id, user2Id, 'active']
    );

    const res = await request(app)
      .delete('/api/couples/me')
      .set('Authorization', `Bearer ${user1Token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('404 — нет пары для разрыва', async () => {
    const res = await request(app)
      .delete('/api/couples/me')
      .set('Authorization', `Bearer ${user1Token}`);

    expect(res.status).toBe(404);
  });
});
