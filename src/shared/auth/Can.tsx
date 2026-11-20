import type { ReactNode } from 'react';
import { ROLES, type Role } from './roles';
import { useRole } from './useRole';

type CanProps = {
  role?: Role;
  children: ReactNode;
  fallback?: ReactNode;
};

/**
 * Renders children when the current role is at least the requested minimum
 * role (defaults to ADMIN). While the role is loading, nothing is rendered
 * so privileged controls never flash for lower roles.
 */
export function Can({ role = ROLES.ADMIN, children, fallback = null }: CanProps) {
  const { hasRole, isLoading } = useRole();

  if (isLoading) {
    return null;
  }

  return hasRole(role) ? <>{children}</> : <>{fallback}</>;
}
