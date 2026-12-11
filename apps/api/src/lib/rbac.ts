/**
 * Role-based access control (RBAC).
 *
 * Routes never check roles directly ("is this user an admin?").
 * They check PERMISSIONS ("can this user delete projects?").
 * That way, adding a role or changing what a role can do is a one-line change here,
 * not a hunt through every route.
 */
export const ROLES = ['owner', 'admin', 'member', 'guest'] as const;
export type Role = (typeof ROLES)[number];

export type Permission =
  | 'org:update'
  | 'org:delete'
  | 'members:read'
  | 'members:manage'
  | 'project:read'
  | 'project:create'
  | 'project:update'
  | 'project:delete';

const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  guest: ['project:read'],
  member: ['project:read', 'project:create', 'project:update', 'members:read'],
  admin: [
    'project:read', 'project:create', 'project:update', 'project:delete',
    'members:read', 'members:manage', 'org:update',
  ],
  owner: [
    'project:read', 'project:create', 'project:update', 'project:delete',
    'members:read', 'members:manage', 'org:update', 'org:delete',
  ],
};

export function can(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

/** Rank is used to stop people granting a role higher than their own. */
const RANK: Record<Role, number> = { guest: 0, member: 1, admin: 2, owner: 3 };
export const outranksOrEquals = (a: Role, b: Role) => RANK[a] >= RANK[b];
