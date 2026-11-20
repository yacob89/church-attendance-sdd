import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { fetchAuthSession } from 'aws-amplify/auth';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Can } from './Can';
import { ROLES } from './roles';

vi.mock('aws-amplify/auth', () => ({
  fetchAuthSession: vi.fn(),
}));

const fetchAuthSessionMock = vi.mocked(fetchAuthSession);

function sessionWithGroups(groups: string[]) {
  return {
    tokens: {
      accessToken: {
        payload: { 'cognito:groups': groups },
      },
    },
  } as unknown as Awaited<ReturnType<typeof fetchAuthSession>>;
}

function renderWithQuery(ui: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });

  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  );
}

describe('Can', () => {
  beforeEach(() => {
    fetchAuthSessionMock.mockReset();
  });

  it('renders admin-only and operator-level controls for ADMIN', async () => {
    fetchAuthSessionMock.mockResolvedValue(sessionWithGroups(['ADMIN']));

    renderWithQuery(
      <div>
        <Can>
          <span>Admin default</span>
        </Can>
        <Can role={ROLES.OPERATOR}>
          <span>Operator control</span>
        </Can>
      </div>,
    );

    expect(await screen.findByText('Admin default')).toBeInTheDocument();
    expect(screen.getByText('Operator control')).toBeInTheDocument();
  });

  it('hides admin-only controls and shows operator-level controls for OPERATOR', async () => {
    fetchAuthSessionMock.mockResolvedValue(
      sessionWithGroups(['VIEWER', 'OPERATOR']),
    );

    renderWithQuery(
      <div>
        <Can fallback={<span>No admin</span>}>
          <span>Admin default</span>
        </Can>
        <Can role={ROLES.OPERATOR}>
          <span>Operator control</span>
        </Can>
      </div>,
    );

    expect(await screen.findByText('Operator control')).toBeInTheDocument();
    expect(screen.getByText('No admin')).toBeInTheDocument();
    expect(screen.queryByText('Admin default')).not.toBeInTheDocument();
  });

  it('hides admin-only and operator-level controls for VIEWER', async () => {
    fetchAuthSessionMock.mockResolvedValue(sessionWithGroups(['VIEWER']));

    renderWithQuery(
      <div>
        <Can fallback={<span>No admin</span>}>
          <span>Admin default</span>
        </Can>
        <Can role={ROLES.OPERATOR} fallback={<span>No operator</span>}>
          <span>Operator control</span>
        </Can>
      </div>,
    );

    expect(await screen.findByText('No admin')).toBeInTheDocument();
    expect(screen.getByText('No operator')).toBeInTheDocument();
    expect(screen.queryByText('Admin default')).not.toBeInTheDocument();
    expect(screen.queryByText('Operator control')).not.toBeInTheDocument();
  });

  it('renders nothing while the role is loading', () => {
    fetchAuthSessionMock.mockReturnValue(new Promise(() => {}));

    renderWithQuery(
      <Can role={ROLES.OPERATOR} fallback={<span>Fallback</span>}>
        <span>Operator control</span>
      </Can>,
    );

    expect(screen.queryByText('Operator control')).not.toBeInTheDocument();
    expect(screen.queryByText('Fallback')).not.toBeInTheDocument();
  });
});
