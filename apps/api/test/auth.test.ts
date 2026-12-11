import { describe, expect, it } from 'vitest';
import { api, signUp } from './helpers.js';

const getRefreshCookie = (res: { headers: Record<string, unknown> }) => {
  const cookies = res.headers['set-cookie'] as string[] | undefined;
  return cookies?.find((c) => c.startsWith('tf_refresh='))?.split(';')[0];
};

describe('auth', () => {
  it('registers, logs in and returns the current user', async () => {
    const reg = await api()
      .post('/api/v1/auth/register')
      .send({ email: 'Ana@Example.com', name: 'Ana', password: 'password123' });
    expect(reg.status).toBe(201);
    expect(reg.body.user.email).toBe('ana@example.com');
    expect(reg.body.user).not.toHaveProperty('passwordHash');

    const login = await api().post('/api/v1/auth/login').send({ email: 'ana@example.com', password: 'password123' });
    expect(login.status).toBe(200);
    expect(getRefreshCookie(login)).toBeDefined();

    const me = await api().get('/api/v1/auth/me').set('Authorization', `Bearer ${login.body.accessToken}`);
    expect(me.body.user.name).toBe('Ana');
  });

  it('rejects duplicate emails and bad input', async () => {
    const body = { email: 'dup@example.com', name: 'Dup', password: 'password123' };
    await api().post('/api/v1/auth/register').send(body);
    expect((await api().post('/api/v1/auth/register').send(body)).status).toBe(409);

    const bad = await api().post('/api/v1/auth/register').send({ email: 'nope', password: '1' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details).toHaveProperty('email');
  });

  it('gives the same answer for unknown email and wrong password', async () => {
    const u = await signUp();
    const wrongPw = await api().post('/api/v1/auth/login').send({ email: u.email, password: 'wrong-password' });
    const noUser = await api().post('/api/v1/auth/login').send({ email: 'ghost@example.com', password: 'x' });
    expect(wrongPw.status).toBe(401);
    expect(noUser.status).toBe(401);
    expect(wrongPw.body.error.message).toBe(noUser.body.error.message);
  });

  it('rotates refresh tokens and revokes the family when an old one is reused', async () => {
    const reg = await api()
      .post('/api/v1/auth/register')
      .send({ email: 'rot@example.com', name: 'Rot', password: 'password123' });
    const first = getRefreshCookie(reg)!;

    const r1 = await api().post('/api/v1/auth/refresh').set('Cookie', first);
    expect(r1.status).toBe(200);
    const second = getRefreshCookie(r1)!;
    expect(second).not.toBe(first);

    // An attacker replays the first (already used) token...
    expect((await api().post('/api/v1/auth/refresh').set('Cookie', first)).status).toBe(401);
    // ...so the legitimate user's newer token is revoked too.
    expect((await api().post('/api/v1/auth/refresh').set('Cookie', second)).status).toBe(401);
  });

  it('logout revokes the refresh token', async () => {
    const reg = await api()
      .post('/api/v1/auth/register')
      .send({ email: 'out@example.com', name: 'Out', password: 'password123' });
    const cookie = getRefreshCookie(reg)!;
    expect((await api().post('/api/v1/auth/logout').set('Cookie', cookie)).status).toBe(204);
    expect((await api().post('/api/v1/auth/refresh').set('Cookie', cookie)).status).toBe(401);
  });

  it('rejects requests without a valid access token', async () => {
    expect((await api().get('/api/v1/orgs')).status).toBe(401);
    expect((await api().get('/api/v1/orgs').set('Authorization', 'Bearer garbage')).status).toBe(401);
  });
});
