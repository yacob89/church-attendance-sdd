export const ROLES = {
  ADMIN: 'ADMIN',
  OPERATOR: 'OPERATOR',
  VIEWER: 'VIEWER',
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

export const ADMIN_GROUP = ROLES.ADMIN;
export const OPERATOR_GROUP = ROLES.OPERATOR;
export const VIEWER_GROUP = ROLES.VIEWER;

export const ROLE_RANK: Record<Role, number> = {
  [ROLES.VIEWER]: 0,
  [ROLES.OPERATOR]: 1,
  [ROLES.ADMIN]: 2,
};

export function hasRole(current: Role, minimum: Role): boolean {
  return ROLE_RANK[current] >= ROLE_RANK[minimum];
}

export function roleFromGroups(groups: unknown): Role {
  if (!Array.isArray(groups)) {
    return ROLES.VIEWER;
  }

  if (groups.includes(ROLES.ADMIN)) {
    return ROLES.ADMIN;
  }

  if (groups.includes(ROLES.OPERATOR)) {
    return ROLES.OPERATOR;
  }

  return ROLES.VIEWER;
}
