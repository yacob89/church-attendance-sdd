import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fetchAuthSession } from 'aws-amplify/auth';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SaintRecord } from '../domain/saint';
import { SaintsPage } from './SaintsPage';

const mockSaints: SaintRecord[] = [
  {
    id: 'saint-charlie',
    firstName: 'Charlie',
    lastName: 'Brown',
    gender: 'MALE',
    username: 'charlie',
    email: 'charlie@example.com',
    phone: null,
    isActive: true,
    tags: [{ id: 'tag-1', name: 'Youth', nameKey: 'youth', color: null }],
  },
  {
    id: 'saint-alice',
    firstName: 'Alice',
    lastName: 'Smith',
    gender: 'FEMALE',
    username: 'alice',
    email: 'alice@example.com',
    phone: null,
    isActive: true,
    tags: [],
  },
  {
    id: 'saint-bob',
    firstName: 'bob',
    lastName: 'Jones',
    gender: 'MALE',
    username: 'bob',
    email: 'bob@example.com',
    phone: null,
    isActive: true,
    tags: [{ id: 'tag-1', name: 'Youth', nameKey: 'youth', color: null }],
  },
];

vi.mock('aws-amplify/auth', () => ({
  fetchAuthSession: vi.fn(),
}));

vi.mock('../hooks/useSaints', () => ({
  useSaints: () => ({
    data: mockSaints,
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
  useCreateSaint: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateSaint: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useArchiveSaint: () => ({ mutate: vi.fn() }),
  useRestoreSaint: () => ({ mutate: vi.fn() }),
  useDeleteSaint: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/features/tags/hooks/useTags', () => ({
  useTags: () => ({
    data: [{ id: 'tag-1', name: 'Youth', nameKey: 'youth', color: null }],
  }),
}));

const fetchAuthSessionMock = vi.mocked(fetchAuthSession);

function renderSaintsPage() {
  fetchAuthSessionMock.mockResolvedValue({
    tokens: { accessToken: { payload: { 'cognito:groups': ['ADMIN'] } } },
  } as unknown as Awaited<ReturnType<typeof fetchAuthSession>>);

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <SaintsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('SaintsPage sorting', () => {
  beforeEach(() => {
    fetchAuthSessionMock.mockReset();
  });

  it('renders saints in ascending full name order by default', async () => {
    renderSaintsPage();

    const columnHeader = await screen.findByRole('columnheader', {
      name: 'Name',
    });
    expect(columnHeader).toHaveAttribute('aria-sort', 'ascending');

    const rows = screen.getAllByTestId(/^saint-row-/);
    expect(rows.map((row) => row.getAttribute('data-testid'))).toEqual([
      'saint-row-Alice Smith',
      'saint-row-bob Jones',
      'saint-row-Charlie Brown',
    ]);
  });

  it('toggles name sort to descending and back to ascending on click', async () => {
    const user = userEvent.setup();
    renderSaintsPage();

    const sortButton = await screen.findByRole('button', { name: 'Name' });
    const columnHeader = screen.getByRole('columnheader', { name: 'Name' });

    // Click to toggle to descending
    await user.click(sortButton);
    expect(columnHeader).toHaveAttribute('aria-sort', 'descending');

    let rows = screen.getAllByTestId(/^saint-row-/);
    expect(rows.map((row) => row.getAttribute('data-testid'))).toEqual([
      'saint-row-Charlie Brown',
      'saint-row-bob Jones',
      'saint-row-Alice Smith',
    ]);

    // Click again to toggle back to ascending
    await user.click(sortButton);
    expect(columnHeader).toHaveAttribute('aria-sort', 'ascending');

    rows = screen.getAllByTestId(/^saint-row-/);
    expect(rows.map((row) => row.getAttribute('data-testid'))).toEqual([
      'saint-row-Alice Smith',
      'saint-row-bob Jones',
      'saint-row-Charlie Brown',
    ]);
  });

  it('composes sort direction with filtering and preserves sort direction on Clear filters', async () => {
    const user = userEvent.setup();
    renderSaintsPage();

    const sortButton = await screen.findByRole('button', { name: 'Name' });
    const columnHeader = screen.getByRole('columnheader', { name: 'Name' });

    // Toggle to descending
    await user.click(sortButton);
    expect(columnHeader).toHaveAttribute('aria-sort', 'descending');

    // Type a query that matches Charlie and bob (both have Youth tag, but let's filter by gender Brothers)
    const brothersButton = screen.getByRole('button', { name: 'Brothers' });
    await user.click(brothersButton);

    let rows = screen.getAllByTestId(/^saint-row-/);
    expect(rows.map((row) => row.getAttribute('data-testid'))).toEqual([
      'saint-row-Charlie Brown',
      'saint-row-bob Jones',
    ]);

    // Clear filters
    const clearButton = screen.getByRole('button', { name: 'Clear filters' });
    await user.click(clearButton);

    // Verify sort direction is still descending and all rows are restored descending
    expect(columnHeader).toHaveAttribute('aria-sort', 'descending');
    rows = screen.getAllByTestId(/^saint-row-/);
    expect(rows.map((row) => row.getAttribute('data-testid'))).toEqual([
      'saint-row-Charlie Brown',
      'saint-row-bob Jones',
      'saint-row-Alice Smith',
    ]);
  });
});
