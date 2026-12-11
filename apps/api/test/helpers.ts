import request from 'supertest';
import { createApp } from '../src/app.js';

export const app = createApp();
export const api = () => request(app);

let counter = 0;

/** Registers a fresh user and returns an authorized request helper for them. */
export async function signUp(name = `user${++counter}`) {
  const email = `${name}-${Date.now()}-${counter}@example.com`;
  const res = await api().post('/api/v1/auth/register').send({ email, name, password: 'password123' });
  if (res.status !== 201) throw new Error(`register failed: ${JSON.stringify(res.body)}`);
  const token: string = res.body.accessToken;
  const auth = { Authorization: `Bearer ${token}` };
  return {
    id: res.body.user.id as string,
    email,
    token,
    get: (url: string) => api().get(url).set(auth),
    post: (url: string, body?: object) => api().post(url).set(auth).send(body),
    patch: (url: string, body?: object) => api().patch(url).set(auth).send(body),
    delete: (url: string) => api().delete(url).set(auth),
  };
}

export type TestUser = Awaited<ReturnType<typeof signUp>>;

export async function createOrg(user: TestUser, name = 'Acme Inc') {
  const res = await user.post('/api/v1/orgs', { name });
  return res.body.org.id as string;
}
