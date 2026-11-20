import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fetchAuthSession } from 'aws-amplify/auth';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TagRecord } from '../domain/tag';
import { TagsPage } from './TagsPage';

const mockTags: TagRecord[] = [
  { id: 'tag-youth', name: 'Youth', nameKey: 'youth', color: null },
  { id: 'tag-elder', name: 'elder', nameKey: 'elder', color: '#2563eb' },
  { id: 'tag-deacon', name: 'Deacon', nameKey: 'deacon', color: '#16a34a' },
];

vi.mock('aws-amplify/auth', () => ({
  fetchAuthSession: vi.fn(),
}));

vi.mock('../hooks/useTags', () => ({
  useTags: () => ({
    data: mockTags,
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
  useCreateTag: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateTag: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteTag: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

const fetchAuthSessionMock = vi.mocked(fetchAuthSession);

function renderTagsPage() {
  fetchAuthSessionMock.mockResolvedValue({
    tokens: { accessToken: { payload: { 'cognito:groups': ['ADMIN'] } } },
  } as unknown as Awaited<ReturnType<typeof fetchAuthSession>>);

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <TagsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('TagsPage sorting', () => {
  beforeEach(() => {
    fetchAuthSessionMock.mockReset();
  });

  it('renders tags in ascending name order by default', async () => {
    renderTagsPage();

    const columnHeader = await screen.findByRole('columnheader', {
      name: 'Tag',
    });
    expect(columnHeader).toHaveAttribute('aria-sort', 'ascending');

    const rows = screen.getAllByTestId(/^tag-row-/);
    expect(rows.map((row) => row.getAttribute('data-testid'))).toEqual([
      'tag-row-Deacon',
      'tag-row-elder',
      'tag-row-Youth',
    ]);
  });

  it('toggles tag sort to descending and back to ascending on click', async () => {
    const user = userEvent.setup();
    renderTagsPage();

    const sortButton = await screen.findByRole('button', { name: 'Tag' });
    const columnHeader = screen.getByRole('columnheader', { name: 'Tag' });

    // Click to toggle to descending
    await user.click(sortButton);
    expect(columnHeader).toHaveAttribute('aria-sort', 'descending');

    let rows = screen.getAllByTestId(/^tag-row-/);
    expect(rows.map((row) => row.getAttribute('data-testid'))).toEqual([
      'tag-row-Youth',
      'tag-row-elder',
      'tag-row-Deacon',
    ]);

    // Click again to toggle back to ascending
    await user.click(sortButton);
    expect(columnHeader).toHaveAttribute('aria-sort', 'ascending');

    rows = screen.getAllByTestId(/^tag-row-/);
    expect(rows.map((row) => row.getAttribute('data-testid'))).toEqual([
      'tag-row-Deacon',
      'tag-row-elder',
      'tag-row-Youth',
    ]);
  });
});
