import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { fetchAuthSession } from 'aws-amplify/auth';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { roleFromGroups } from './roles';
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
  it('returns ADMIN for the admin group', () => {
    expect(roleFromGroups(['ADMIN'])).toBe('ADMIN');
  });

  it('returns VIEWER for other groups', () => {
    expect(roleFromGroups(['VIEWER'])).toBe('VIEWER');
  });

  it('returns VIEWER for missing or malformed claims', () => {
    expect(roleFromGroups(undefined)).toBe('VIEWER');
    expect(roleFromGroups('ADMIN')).toBe('VIEWER');
  });
});

describe('useRole', () => {
  beforeEach(() => {
    fetchAuthSessionMock.mockReset();
  });

  it('resolves ADMIN from the access token groups', async () => {
    fetchAuthSessionMock.mockResolvedValue(sessionWithGroups(['ADMIN']));

    const { result } = renderRoleHook();

    await waitFor(() => expect(result.current.isAdmin).toBe(true));
    expect(result.current.role).toBe('ADMIN');
  });

  it('resolves VIEWER when no admin group is present', async () => {
    fetchAuthSessionMock.mockResolvedValue(sessionWithGroups(['VIEWER']));

    const { result } = renderRoleHook();

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.role).toBe('VIEWER');
    expect(result.current.isAdmin).toBe(false);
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
  });
});
