import { describe, expect, it } from 'vitest';
import { createOrg, signUp } from './helpers.js';

/**
 * The most important tests in the project: one tenant must NEVER
 * see or change another tenant's data, even with a correct id.
 */
describe('tenant isolation', () => {
  it('an outsider cannot see an org, and gets 404 (not 403)', async () => {
    const alice = await signUp('alice');
    const mallory = await signUp('mallory');
    const orgA = await createOrg(alice);

    const res = await mallory.get(`/api/v1/orgs/${orgA}`);
    expect(res.status).toBe(404);
    expect((await mallory.get(`/api/v1/orgs/${orgA}/projects`)).status).toBe(404);
  });

  it('a project id from org A is invisible through org B (no IDOR)', async () => {
    const alice = await signUp('alice');
    const mallory = await signUp('mallory');
    const orgA = await createOrg(alice, 'Org A');
    const orgB = await createOrg(mallory, 'Org B');

    const created = await alice.post(`/api/v1/orgs/${orgA}/projects`, { name: 'Secret', key: 'SEC' });
    const projectId = created.body.project.id;

    // Mallory is a legit owner of org B and puts org A's project id in org B's URL.
    expect((await mallory.get(`/api/v1/orgs/${orgB}/projects/${projectId}`)).status).toBe(404);
    expect((await mallory.patch(`/api/v1/orgs/${orgB}/projects/${projectId}`, { name: 'pwned' })).status).toBe(404);
    expect((await mallory.delete(`/api/v1/orgs/${orgB}/projects/${projectId}`)).status).toBe(404);

    const list = await mallory.get(`/api/v1/orgs/${orgB}/projects`);
    expect(list.body.projects).toHaveLength(0);

    const still = await alice.get(`/api/v1/orgs/${orgA}/projects/${projectId}`);
    expect(still.body.project.name).toBe('Secret');
  });

  it('lists only the orgs I belong to, with my role', async () => {
    const alice = await signUp('alice');
    const bob = await signUp('bob');
    await createOrg(alice, 'Alice Co');
    await createOrg(bob, 'Bob Co');

    const res = await alice.get('/api/v1/orgs');
    expect(res.body.orgs).toHaveLength(1);
    expect(res.body.orgs[0]).toMatchObject({ name: 'Alice Co', role: 'owner' });
  });
});
