/**
 * HTTP-layer tests that need no database: routing, auth guard, validation,
 * security headers and error format.
 */
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { createApp } = require('../../src/app');

const app = createApp();

describe('HTTP layer (no database)', () => {
  test('GET /api/health responds ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ success: true, data: { status: 'ok' } });
  });

  test('GET /api/config reports uploads disabled without Cloudinary', async () => {
    const res = await request(app).get('/api/config');
    expect(res.body.data.uploadsEnabled).toBe(false);
  });

  test('security headers are set by helmet', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  test('CORS allows the configured client origin only', async () => {
    const ok = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    const bad = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    expect(bad.headers['access-control-allow-origin']).toBeUndefined();
  });

  test.each(['/api/dashboard', '/api/customers', '/api/bookings', '/api/payments', '/api/reports/summary'])(
    'protected route %s requires a token',
    async (url) => {
      const res = await request(app).get(url);
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    }
  );

  test('rejects a malformed or forged token', async () => {
    const forged = jwt.sign({ sub: '64b7f0f0f0f0f0f0f0f0f0f0' }, 'wrong-secret');
    const res = await request(app).get('/api/dashboard').set('Authorization', `Bearer ${forged}`);
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid token');
  });

  test('login validates input before touching the database', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.errors.map((e) => e.field)).toEqual(expect.arrayContaining(['body.email', 'body.password']));
  });

  test('malformed JSON returns a clean 400', async () => {
    const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{"email":');
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Malformed JSON body');
  });

  test('public tracking validates the booking ID format', async () => {
    const res = await request(app).get('/api/track/%24where');
    expect(res.status).toBe(400);
  });
});
