import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../app';
import { decideInitialStatus, DEFAULT_ORG_SETTINGS } from '../services/settings';
import { sniffImage, storage, verifySignedUrl } from '../services/storage';
import { passToken } from '../utils/crypto';

// These tests exercise request handling that is decided before any database access.
const app = createApp();

describe('authentication & authorization gates', () => {
  it.each(['/api/visitors', '/api/visits', '/api/users', '/api/bootstrap', '/api/audit-logs', '/api/organizations'])('%s requires a bearer token', async (path) => {
    const res = await request(app).get(path);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects a forged access token', async () => {
    const res = await request(app).get('/api/visitors').set('Authorization', 'Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.bad');
    expect(res.status).toBe(401);
  });

  it('requires the CSRF header on cookie-authenticated refresh', async () => {
    const res = await request(app).post('/api/auth/refresh').set('Cookie', 'gf_rt=abc.1');
    expect(res.status).toBe(403);
  });

  it('validates login input before touching the database', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'not-an-email', password: '' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
  });

  it('returns 404 for malformed pass tokens without lookup', async () => {
    const res = await request(app).get('/api/passes/<script>');
    expect(res.status).toBe(404);
  });

  it('sets security headers', async () => {
    const res = await request(app).get('/api/visitors');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-request-id']).toBeTruthy();
  });
});

describe('signed file URLs', () => {
  it('accepts a fresh signature and rejects tampering or expiry', () => {
    const url = new URL(storage.signedUrl('org1/visitors/a.jpg', 60), 'http://x');
    const key = decodeURIComponent(url.pathname.replace('/api/files/', ''));
    const exp = url.searchParams.get('exp')!;
    const sig = url.searchParams.get('sig')!;
    expect(verifySignedUrl(key, exp, sig)).toBe(true);
    expect(verifySignedUrl('org2/visitors/a.jpg', exp, sig)).toBe(false);
    expect(verifySignedUrl(key, String(Number(exp) + 1), sig)).toBe(false);
    expect(verifySignedUrl(key, '1', sig)).toBe(false);
  });

  it('rejects unsigned file requests', async () => {
    const res = await request(app).get('/api/files/org1%2Fvisitors%2Fa.jpg');
    expect(res.status).toBe(403);
  });
});

describe('upload content sniffing', () => {
  it('identifies images by magic bytes, not extension', () => {
    expect(sniffImage(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(sniffImage(Buffer.from([0x89, 0x50, 0x4e, 0x47]))).toBe('image/png');
    expect(sniffImage(Buffer.from('<svg onload=alert(1)>'))).toBeNull();
  });
});

describe('pass tokens', () => {
  it('are opaque, unique and contain no personal data', () => {
    const tokens = new Set(Array.from({ length: 2000 }, () => passToken()));
    expect(tokens.size).toBe(2000);
    for (const t of tokens) expect(t).toMatch(/^[a-z2-9]{22}$/);
  });
});

describe('approval policy', () => {
  const s = DEFAULT_ORG_SETTINGS;
  it('auto-approves configured visitor types', () => {
    expect(decideInitialStatus(s, { visitorType: 'DELIVERY', createdBy: 'a', hostUserId: 'b', isInvitation: false }).status).toBe('APPROVED');
  });
  it('pre-approves visits registered by the host', () => {
    expect(decideInitialStatus(s, { visitorType: 'VENDOR', createdBy: 'h', hostUserId: 'h', isInvitation: true }).status).toBe('INVITED');
  });
  it('requires approval when someone else registers a visit', () => {
    expect(decideInitialStatus(s, { visitorType: 'VENDOR', createdBy: 'reception', hostUserId: 'h', isInvitation: false }).status).toBe('PENDING_APPROVAL');
  });
  it('ALL mode always requires approval', () => {
    expect(decideInitialStatus({ ...s, approval: { ...s.approval, mode: 'ALL' } }, { visitorType: 'DELIVERY', createdBy: 'h', hostUserId: 'h', isInvitation: false }).status).toBe('PENDING_APPROVAL');
  });
});
