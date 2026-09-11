import { beforeAll, beforeEach, afterAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../app.js';
import Url from '../models/Url.js';
import { nanoid } from 'nanoid';

vi.mock('nanoid', () => ({ nanoid: vi.fn() }));

let mongoServer;

const createRequest = (payload) => request(app).post('/api/urls').send(payload);

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

beforeEach(async () => {
  await Url.deleteMany({});
  nanoid.mockReset();
  nanoid.mockReturnValue('abc1234');
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('URL API', () => {
  it('creates a valid URL', async () => {
    const response = await createRequest({
      originalUrl: 'https://example.com/articles/one',
      customAlias: 'article-one'
    });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toMatchObject({
      originalUrl: 'https://example.com/articles/one',
      customAlias: 'article-one',
      shortCode: 'article-one',
      clickCount: 0,
      isActive: true
    });
    expect(response.body.data.shortUrl).toContain('/article-one');
  });

  it.each(['javascript:alert(1)', 'data:text/plain,unsafe', 'file:///tmp/file', 'ftp://example.com'])('rejects dangerous URL protocol: %s', async (originalUrl) => {
    const response = await createRequest({ originalUrl });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_URL');
  });

  it('rejects a duplicate alias with a conflict', async () => {
    await createRequest({ originalUrl: 'https://example.com/one', customAlias: 'same-link' });
    const response = await createRequest({ originalUrl: 'https://example.com/two', customAlias: 'SAME-LINK' });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('ALIAS_IN_USE');
  });

  it('retries when generated short code collides', async () => {
    await Url.create({ originalUrl: 'https://example.com/existing', shortCode: 'abc1234' });
    nanoid.mockReturnValueOnce('abc1234').mockReturnValueOnce('fresh12');

    const response = await createRequest({ originalUrl: 'https://example.com/new' });

    expect(response.status).toBe(201);
    expect(response.body.data.shortCode).toBe('fresh12');
  });

  it('redirects and atomically records a click event', async () => {
    const created = await createRequest({ originalUrl: 'https://example.com/target', customAlias: 'redirect-me' });

    const response = await request(app)
      .get('/redirect-me')
      .set('referer', 'https://news.example.com/story')
      .set('user-agent', 'vitest-agent');
    const storedUrl = await Url.findById(created.body.data.id);

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('https://example.com/target');
    expect(storedUrl.clickCount).toBe(1);
    expect(storedUrl.lastClickedAt).toBeInstanceOf(Date);
    expect(storedUrl.clickEvents).toHaveLength(1);
    expect(storedUrl.clickEvents[0]).toMatchObject({
      referrer: 'https://news.example.com/story',
      userAgent: 'vitest-agent'
    });
  });

  it('returns a not-found error for an unknown short code', async () => {
    const response = await request(app).get('/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('SHORT_URL_NOT_FOUND');
  });

  it('rejects an expired URL without recording a click', async () => {
    await Url.create({
      originalUrl: 'https://example.com/expired',
      shortCode: 'expired1',
      expiresAt: new Date(Date.now() - 1000)
    });

    const response = await request(app).get('/expired1');
    const storedUrl = await Url.findOne({ shortCode: 'expired1' });

    expect(response.status).toBe(410);
    expect(response.body.error.code).toBe('URL_EXPIRED');
    expect(storedUrl.clickCount).toBe(0);
  });

  it('deletes a URL and returns not found afterward', async () => {
    const created = await createRequest({ originalUrl: 'https://example.com/delete-me' });
    const id = created.body.data.id;

    const deleteResponse = await request(app).delete(`/api/urls/${id}`);
    const getResponse = await request(app).get(`/api/urls/${id}`);

    expect(deleteResponse.status).toBe(200);
    expect(deleteResponse.body).toEqual({ success: true, data: { message: 'URL deleted' } });
    expect(getResponse.status).toBe(404);
    expect(getResponse.body.error.code).toBe('URL_NOT_FOUND');
  });

  it('returns paginated URL data and metadata', async () => {
    await Promise.all([
      Url.create({ originalUrl: 'https://example.com/one', shortCode: 'page001' }),
      Url.create({ originalUrl: 'https://example.com/two', shortCode: 'page002' }),
      Url.create({ originalUrl: 'https://example.com/three', shortCode: 'page003' })
    ]);

    const response = await request(app).get('/api/urls?page=2&limit=2');

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.pagination).toMatchObject({
      page: 2,
      limit: 2,
      total: 3,
      totalPages: 2,
      hasNextPage: false,
      hasPreviousPage: true
    });
  });

  it('returns analytics with click history', async () => {
    const created = await createRequest({ originalUrl: 'https://example.com/analytics', customAlias: 'analytics-link' });
    await request(app).get('/analytics-link').set('referer', 'https://example.com/ref');

    const response = await request(app).get(`/api/urls/${created.body.data.id}/analytics`);

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      id: created.body.data.id,
      clickCount: 1,
      lastClickedAt: expect.any(String),
      clickHistory: [expect.objectContaining({ referrer: 'https://example.com/ref' })]
    });
  });

  it('enforces the API rate limit when practical', async () => {
    const responses = await Promise.all(
      Array.from({ length: 101 }, () => request(app).get('/api/health'))
    );

    expect(responses.some((response) => response.status === 429)).toBe(true);
  });
});
