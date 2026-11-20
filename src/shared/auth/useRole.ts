import { useQuery } from '@tanstack/react-query';
import { fetchAuthSession } from 'aws-amplify/auth';
import {
  ROLES,
  hasRole as hasMinimumRole,
  roleFromGroups,
  type Role,
} from './roles';

export const roleQueryKey = ['auth', 'role'] as const;

export async function fetchRole(): Promise<Role> {
  const session = await fetchAuthSession();
  const groups = session.tokens?.accessToken.payload['cognito:groups'];

  return roleFromGroups(groups);
}

export type UseRoleResult = {
  role: Role;
  isAdmin: boolean;
  hasRole: (minimum: Role) => boolean;
  isLoading: boolean;
  isError: boolean;
};

export function useRole(): UseRoleResult {
  const query = useQuery({
    queryKey: roleQueryKey,
    queryFn: fetchRole,
    staleTime: 5 * 60_000,
  });

  const role = query.data ?? ROLES.VIEWER;

  return {
    role,
    isAdmin: role === ROLES.ADMIN,
    hasRole: (minimum: Role) => hasMinimumRole(role, minimum),
    isLoading: query.isLoading,
    isError: query.isError,
  };
}
