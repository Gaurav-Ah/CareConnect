const request = require('supertest');
const { app, server } = require('../server');

afterAll((done) => {
  if (server && server.listening) {
    server.close(done);
  } else {
    done();
  }
});

describe('CareConnect Production Readiness Smoke Tests', () => {
  test('GET / returns landing page HTML', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/html/);
    expect(res.text).toContain('CareConnect');
  });

  test('GET /privacy.html and /terms.html return 200', async () => {
    const privacy = await request(app).get('/privacy.html');
    const terms = await request(app).get('/terms.html');
    expect(privacy.status).toBe(200);
    expect(terms.status).toBe(200);
    expect(privacy.text).toContain('Gaurav Ahire');
    expect(terms.text).toContain('Gaurav Ahire');
  });

  test('GET /robots.txt and /sitemap.xml return 200', async () => {
    const robots = await request(app).get('/robots.txt');
    const sitemap = await request(app).get('/sitemap.xml');
    expect(robots.status).toBe(200);
    expect(sitemap.status).toBe(200);
  });

  test('GET /api/unknown returns 404 JSON', async () => {
    const res = await request(app).get('/api/unknown');
    expect(res.status).toBe(404);
    expect(res.body.message).toBe('API route not found');
  });

  test('GET /nonexistent-page returns custom 404 HTML', async () => {
    const res = await request(app).get('/nonexistent-page');
    expect(res.status).toBe(404);
    expect(res.text).toContain('Page Not Found');
  });

  test('Protected routes reject unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/mood');
    expect(res.status).toBe(401);
  });

  test('POST /api/auth/login validates missing credentials with 400', async () => {
    const res = await request(app).post('/api/auth/login').send({});
    expect(res.status).toBe(400);
  });
});
