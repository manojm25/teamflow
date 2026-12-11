import { describe, expect, it } from 'vitest';
import { createOrg, signUp } from './helpers.js';

describe('projects', () => {
  it('rejects a duplicate key within one org, but allows it in another org', async () => {
    const alice = await signUp();
    const bob = await signUp();
    const orgA = await createOrg(alice);
    const orgB = await createOrg(bob);

    expect((await alice.post(`/api/v1/orgs/${orgA}/projects`, { name: 'Web', key: 'web' })).body.project.key).toBe('WEB');
    expect((await alice.post(`/api/v1/orgs/${orgA}/projects`, { name: 'Web 2', key: 'WEB' })).status).toBe(409);
    expect((await bob.post(`/api/v1/orgs/${orgB}/projects`, { name: 'Web', key: 'WEB' })).status).toBe(201);
  });

  it('pages through results with a cursor, without duplicates', async () => {
    const u = await signUp();
    const orgId = await createOrg(u);
    for (let i = 0; i < 5; i++) {
      await u.post(`/api/v1/orgs/${orgId}/projects`, { name: `P${i}`, key: `P${i}A` });
    }
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const qs: string = cursor ? `&cursor=${cursor}` : '';
      const res = await u.get(`/api/v1/orgs/${orgId}/projects?limit=2${qs}`);
      seen.push(...res.body.projects.map((p: { name: string }) => p.name));
      cursor = res.body.nextCursor;
    } while (cursor);
    expect(seen).toEqual(['P4', 'P3', 'P2', 'P1', 'P0']);
  });

  it('hides archived projects unless asked', async () => {
    const u = await signUp();
    const orgId = await createOrg(u);
    const p = await u.post(`/api/v1/orgs/${orgId}/projects`, { name: 'Old', key: 'OLD' });
    await u.patch(`/api/v1/orgs/${orgId}/projects/${p.body.project.id}`, { archived: true });

    expect((await u.get(`/api/v1/orgs/${orgId}/projects`)).body.projects).toHaveLength(0);
    expect((await u.get(`/api/v1/orgs/${orgId}/projects?includeArchived=true`)).body.projects).toHaveLength(1);
  });

  it('returns 404 for malformed ids instead of crashing', async () => {
    const u = await signUp();
    const orgId = await createOrg(u);
    expect((await u.get(`/api/v1/orgs/${orgId}/projects/not-an-id`)).status).toBe(404);
    expect((await u.get('/api/v1/orgs/not-an-id')).status).toBe(404);
  });
});
