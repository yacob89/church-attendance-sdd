import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { fetchAuthSession } from 'aws-amplify/auth';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hasRole, ROLES, roleFromGroups } from './roles';
import { useRole } from './useRole';

vi.mock('aws-amplify/auth', () => ({
  fetchAuthSession: vi.fn(),
}));

const fetchAuthSessionMock = vi.mocked(fetchAuthSession);

function renderRoleHook() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  }

  return renderHook(() => useRole(), { wrapper: Wrapper });
}

function sessionWithGroups(groups: string[]) {
  return {
    tokens: {
      accessToken: {
        payload: { 'cognito:groups': groups },
      },
    },
  } as unknown as Awaited<ReturnType<typeof fetchAuthSession>>;
}

describe('roleFromGroups', () => {
  it('returns VIEWER for empty groups', () => {
    expect(roleFromGroups([])).toBe('VIEWER');
  });

  it('returns VIEWER for VIEWER only', () => {
    expect(roleFromGroups(['VIEWER'])).toBe('VIEWER');
  });

  it('returns OPERATOR for OPERATOR only', () => {
    expect(roleFromGroups(['OPERATOR'])).toBe('OPERATOR');
  });

  it('returns OPERATOR when user belongs to VIEWER and OPERATOR', () => {
    expect(roleFromGroups(['VIEWER', 'OPERATOR'])).toBe('OPERATOR');
  });

  it('returns ADMIN when user belongs to OPERATOR and ADMIN', () => {
    expect(roleFromGroups(['OPERATOR', 'ADMIN'])).toBe('ADMIN');
    expect(roleFromGroups(['VIEWER', 'OPERATOR', 'ADMIN'])).toBe('ADMIN');
  });

  it('returns ADMIN for the admin group', () => {
    expect(roleFromGroups(['ADMIN'])).toBe('ADMIN');
  });

  it('returns VIEWER for missing or non-array input', () => {
    expect(roleFromGroups(undefined)).toBe('VIEWER');
    expect(roleFromGroups(null)).toBe('VIEWER');
    expect(roleFromGroups('ADMIN')).toBe('VIEWER');
    expect(roleFromGroups('OPERATOR')).toBe('VIEWER');
    expect(roleFromGroups({ ADMIN: true })).toBe('VIEWER');
  });
});

describe('hasRole', () => {
  it('orders ADMIN > OPERATOR > VIEWER', () => {
    expect(hasRole(ROLES.ADMIN, ROLES.ADMIN)).toBe(true);
    expect(hasRole(ROLES.ADMIN, ROLES.OPERATOR)).toBe(true);
    expect(hasRole(ROLES.ADMIN, ROLES.VIEWER)).toBe(true);

    expect(hasRole(ROLES.OPERATOR, ROLES.ADMIN)).toBe(false);
    expect(hasRole(ROLES.OPERATOR, ROLES.OPERATOR)).toBe(true);
    expect(hasRole(ROLES.OPERATOR, ROLES.VIEWER)).toBe(true);

    expect(hasRole(ROLES.VIEWER, ROLES.ADMIN)).toBe(false);
    expect(hasRole(ROLES.VIEWER, ROLES.OPERATOR)).toBe(false);
    expect(hasRole(ROLES.VIEWER, ROLES.VIEWER)).toBe(true);
  });
});

describe('useRole', () => {
  beforeEach(() => {
    fetchAuthSessionMock.mockReset();
  });

  it('resolves ADMIN and passes all role checks', async () => {
    fetchAuthSessionMock.mockResolvedValue(sessionWithGroups(['ADMIN']));

    const { result } = renderRoleHook();

    await waitFor(() => expect(result.current.isAdmin).toBe(true));
    expect(result.current.role).toBe('ADMIN');
    expect(result.current.hasRole(ROLES.ADMIN)).toBe(true);
    expect(result.current.hasRole(ROLES.OPERATOR)).toBe(true);
    expect(result.current.hasRole(ROLES.VIEWER)).toBe(true);
  });

  it('resolves OPERATOR and passes operator/viewer checks but not admin', async () => {
    fetchAuthSessionMock.mockResolvedValue(
      sessionWithGroups(['VIEWER', 'OPERATOR']),
    );

    const { result } = renderRoleHook();

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.role).toBe('OPERATOR');
    expect(result.current.isAdmin).toBe(false);
    expect(result.current.hasRole(ROLES.ADMIN)).toBe(false);
    expect(result.current.hasRole(ROLES.OPERATOR)).toBe(true);
    expect(result.current.hasRole(ROLES.VIEWER)).toBe(true);
  });

  it('resolves VIEWER when no higher group is present', async () => {
    fetchAuthSessionMock.mockResolvedValue(sessionWithGroups(['VIEWER']));

    const { result } = renderRoleHook();

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.role).toBe('VIEWER');
    expect(result.current.isAdmin).toBe(false);
    expect(result.current.hasRole(ROLES.ADMIN)).toBe(false);
    expect(result.current.hasRole(ROLES.OPERATOR)).toBe(false);
    expect(result.current.hasRole(ROLES.VIEWER)).toBe(true);
  });

  it('treats a missing groups claim as VIEWER', async () => {
    fetchAuthSessionMock.mockResolvedValue({
      tokens: undefined,
    } as unknown as Awaited<ReturnType<typeof fetchAuthSession>>);

    const { result } = renderRoleHook();

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.role).toBe('VIEWER');
    expect(result.current.isError).toBe(false);
  });

  it('falls back to VIEWER when the session cannot be read', async () => {
    fetchAuthSessionMock.mockRejectedValue(new Error('no session'));

    const { result } = renderRoleHook();

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.role).toBe('VIEWER');
    expect(result.current.isAdmin).toBe(false);
    expect(result.current.hasRole(ROLES.OPERATOR)).toBe(false);
  });
});
