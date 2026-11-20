export const ROLES = {
  ADMIN: 'ADMIN',
  VIEWER: 'VIEWER',
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

export const ADMIN_GROUP = ROLES.ADMIN;

export function roleFromGroups(groups: unknown): Role {
  if (Array.isArray(groups) && groups.includes(ADMIN_GROUP)) {
    return ROLES.ADMIN;
  }

  return ROLES.VIEWER;
}
