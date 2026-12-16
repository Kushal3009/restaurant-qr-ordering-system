import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../backend/src/app.js';

const app = createApp();

describe('backend foundation', () => {
  it('returns service metadata', async () => {
    const response = await request(app).get('/api/v1');
    expect(response.status).toBe(200);
    expect(response.body.data.version).toBe('v1');
    expect(response.body.requestId).toEqual(expect.any(String));
  });

  it('reports process liveness without a database', async () => {
    const response = await request(app).get('/api/v1/health/live');
    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('alive');
  });

  it('rejects an invalid payload with a safe message', async () => {
    const response = await request(app).post('/api/v1/demo/validate').send({ name: '' });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('accepts a valid payload', async () => {
    const response = await request(app).post('/api/v1/demo/validate').send({ name: 'Guest' });
    expect(response.status).toBe(200);
    expect(response.body.data.greeting).toBe('Hello, Guest');
  });

  it('reports unknown routes', async () => {
    const response = await request(app).get('/api/v1/nonexistent');
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});
