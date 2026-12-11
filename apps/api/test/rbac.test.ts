import { describe, expect, it } from 'vitest';
import { createOrg, signUp, type TestUser } from './helpers.js';

async function orgWith(roles: Array<'admin' | 'member' | 'guest'>) {
  const owner = await signUp('owner');
  const orgId = await createOrg(owner);
  const users: TestUser[] = [];
  for (const role of roles) {
    const u = await signUp(role);
    const res = await owner.post(`/api/v1/orgs/${orgId}/members`, { email: u.email, role });
    expect(res.status).toBe(201);
    users.push(u);
  }
  return { owner, orgId, users };
}

describe('roles and permissions', () => {
  it('guests can read but not create projects', async () => {
    const { owner, orgId, users: [guest] } = await orgWith(['guest']);
    await owner.post(`/api/v1/orgs/${orgId}/projects`, { name: 'Web', key: 'WEB' });

    expect((await guest!.get(`/api/v1/orgs/${orgId}/projects`)).body.projects).toHaveLength(1);
    expect((await guest!.post(`/api/v1/orgs/${orgId}/projects`, { name: 'X', key: 'XX' })).status).toBe(403);
  });

  it('members can create but not delete projects; admins can delete', async () => {
    const { orgId, users: [admin, member] } = await orgWith(['admin', 'member']);
    const created = await member!.post(`/api/v1/orgs/${orgId}/projects`, { name: 'Api', key: 'API' });
    expect(created.status).toBe(201);
    const url = `/api/v1/orgs/${orgId}/projects/${created.body.project.id}`;

    expect((await member!.delete(url)).status).toBe(403);
    expect((await admin!.delete(url)).status).toBe(204);
  });

  it('nobody can grant a role higher than their own', async () => {
    const { orgId, users: [admin] } = await orgWith(['admin']);
    const target = await signUp('target');
    const res = await admin!.post(`/api/v1/orgs/${orgId}/members`, { email: target.email, role: 'owner' });
    expect(res.status).toBe(403);
  });

  it('admins cannot demote or remove owners', async () => {
    const { owner, orgId, users: [admin] } = await orgWith(['admin']);
    expect((await admin!.patch(`/api/v1/orgs/${orgId}/members/${owner.id}`, { role: 'member' })).status).toBe(403);
    expect((await admin!.delete(`/api/v1/orgs/${orgId}/members/${owner.id}`)).status).toBe(403);
  });

  it('the last owner cannot leave or demote themselves', async () => {
    const { owner, orgId } = await orgWith([]);
    expect((await owner.patch(`/api/v1/orgs/${orgId}/members/${owner.id}`, { role: 'admin' })).status).toBe(400);
    expect((await owner.delete(`/api/v1/orgs/${orgId}/members/${owner.id}`)).status).toBe(400);
  });
});
