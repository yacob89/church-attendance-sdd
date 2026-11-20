import type { ReactNode } from 'react';
import { ROLES, type Role } from './roles';
import { useRole } from './useRole';

type CanProps = {
  role?: Role;
  children: ReactNode;
  fallback?: ReactNode;
};

/**
 * Renders children only for the requested role. While the role is loading,
 * nothing is rendered so admin controls never flash for viewers.
 */
export function Can({ role = ROLES.ADMIN, children, fallback = null }: CanProps) {
  const { role: currentRole, isLoading } = useRole();

  if (isLoading) {
    return null;
  }

  return currentRole === role ? <>{children}</> : <>{fallback}</>;
}
