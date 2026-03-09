import request from 'supertest';
import app from '../../../app';
import db from '../../../config/database';
import redis from '../../../config/redis';

afterAll(async () => {
  await db.end();
  redis.disconnect();
});

beforeEach(async () => {
  await db.execute('DELETE FROM users');
});

// ============ РЕГИСТРАЦИЯ ============

describe('POST /api/auth/register', () => {
  it('201 — успешная регистрация с валидными данными', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'test@test.com', password: 'Password123!', name: 'Тест' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('test@test.com');
    expect(res.body.data.user.name).toBe('Тест');
    expect(res.body.data.user.password_hash).toBeUndefined();
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.refreshToken).toBeDefined();
  });

  it('400 — невалидный email', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'not-an-email', password: 'Password123!' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('400 — пароль короче 8 символов', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'test@test.com', password: '123' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('409 — повторная регистрация с тем же email', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ email: 'dup@test.com', password: 'Password123!' });

    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'dup@test.com', password: 'Password123!' });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });
});

// ============ ЛОГИН ============

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ email: 'login@test.com', password: 'Password123!', name: 'Логин' });
  });

  it('200 — успешный логин', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'login@test.com', password: 'Password123!' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('login@test.com');
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.refreshToken).toBeDefined();
  });

  it('401 — неверный пароль', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'login@test.com', password: 'WrongPass123!' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('401 — несуществующий email', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'noone@test.com', password: 'Password123!' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });
});

// ============ ЗАЩИЩЁННЫЙ МАРШРУТ /me ============

describe('GET /api/auth/me', () => {
  it('200 — возвращает текущего пользователя по токену', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ email: 'me@test.com', password: 'Password123!' });

    const token = reg.body.data.accessToken;

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe('me@test.com');
  });

  it('401 — без токена', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('401 — невалидный токен', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.token.here');

    expect(res.status).toBe(401);
  });
});

// ============ ОБНОВЛЕНИЕ ТОКЕНОВ ============

describe('POST /api/auth/refresh', () => {
  it('200 — выдаёт новую пару токенов', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ email: 'refresh@test.com', password: 'Password123!' });

    const res = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: reg.body.data.refreshToken });

    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.refreshToken).toBeDefined();
  });

  it('401 — невалидный refresh token', async () => {
    const res = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: 'invalid-token' });

    expect(res.status).toBe(401);
  });
});

// ============ ВЫХОД ============

describe('POST /api/auth/logout', () => {
  it('200 — удаляет refresh token', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ email: 'logout@test.com', password: 'Password123!' });

    const refreshToken = reg.body.data.refreshToken;

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .send({ refreshToken });

    expect(logoutRes.status).toBe(200);

    // После logout refresh не должен работать
    const refreshRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken });

    expect(refreshRes.status).toBe(401);
  });
});
