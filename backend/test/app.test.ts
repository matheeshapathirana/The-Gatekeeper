// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import express from 'express';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError, errorHandler } from '../src/errors.js';
import { createTestContext, type TestContext } from './helpers/app.js';

describe('app', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestContext();
  });
  afterAll(async () => {
    await ctx.close();
  });

  it('GET /api/health answers 200 when the database answers', async () => {
    const res = await request(ctx.app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('answers 400 VALIDATION for a malformed JSON body', async () => {
    const res = await request(ctx.app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{not json');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
  });

  it('answers 413 instead of 500 for a body over the size limit', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(ctx.app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ filler: 'x'.repeat(200_000) }));
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });

  it('answers 404 NOT_FOUND for an unknown API route', async () => {
    const res = await request(ctx.app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe('errorHandler', () => {
  const app = express();
  app.get('/known', () => {
    throw new AppError(409, 'X', 'm', { a: 1 });
  });
  app.get('/unknown', () => {
    throw new Error('secret');
  });
  app.use(errorHandler);

  it('maps an AppError to its status, code and details', async () => {
    const res = await request(app).get('/known');
    expect(res.status).toBe(409);
    expect(res.body.error).toEqual({ code: 'X', message: 'm', details: { a: 1 } });
  });

  it('hides the message of an unexpected error behind 500 INTERNAL', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(app).get('/unknown');
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL');
    expect(JSON.stringify(res.body)).not.toContain('secret');
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
