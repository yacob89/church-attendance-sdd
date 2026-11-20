import { useQuery } from '@tanstack/react-query';
import { fetchAuthSession } from 'aws-amplify/auth';
import { ROLES, roleFromGroups, type Role } from './roles';

export const roleQueryKey = ['auth', 'role'] as const;

export async function fetchRole(): Promise<Role> {
  const session = await fetchAuthSession();
  const groups = session.tokens?.accessToken.payload['cognito:groups'];

  return roleFromGroups(groups);
}

export type UseRoleResult = {
  role: Role;
  isAdmin: boolean;
  isLoading: boolean;
  isError: boolean;
};

export function useRole(): UseRoleResult {
  const query = useQuery({
    queryKey: roleQueryKey,
    queryFn: fetchRole,
    staleTime: 5 * 60_000,
  });

  return {
    role: query.data ?? ROLES.VIEWER,
    isAdmin: query.data === ROLES.ADMIN,
    isLoading: query.isLoading,
    isError: query.isError,
  };
}
