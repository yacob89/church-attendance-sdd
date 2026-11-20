import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fetchAuthSession } from 'aws-amplify/auth';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MeetingTypeRecord } from '../domain/meetingType';
import { MeetingTypesPage } from './MeetingTypesPage';

const mockMeetingTypes: MeetingTypeRecord[] = [
  {
    id: 'type-prayer',
    name: 'Prayer',
    nameKey: 'prayer',
    description: 'Weekly prayer',
    isActive: true,
  },
  {
    id: 'type-table',
    name: "Lord's Table",
    nameKey: "lord's table",
    description: 'Sunday morning',
    isActive: true,
  },
  {
    id: 'type-gospel',
    name: 'gospel',
    nameKey: 'gospel',
    description: 'Friday outreach',
    isActive: true,
  },
];

vi.mock('aws-amplify/auth', () => ({
  fetchAuthSession: vi.fn(),
}));

vi.mock('../hooks/useMeetingTypes', () => ({
  useMeetingTypes: () => ({
    data: mockMeetingTypes,
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
  useCreateMeetingType: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateMeetingType: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRetireMeetingType: () => ({ mutate: vi.fn() }),
  useReactivateMeetingType: () => ({ mutate: vi.fn() }),
  useDeleteMeetingType: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

const fetchAuthSessionMock = vi.mocked(fetchAuthSession);

function renderMeetingTypesPage() {
  fetchAuthSessionMock.mockResolvedValue({
    tokens: { accessToken: { payload: { 'cognito:groups': ['ADMIN'] } } },
  } as unknown as Awaited<ReturnType<typeof fetchAuthSession>>);

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <MeetingTypesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('MeetingTypesPage sorting', () => {
  beforeEach(() => {
    fetchAuthSessionMock.mockReset();
  });

  it('renders meeting types in ascending name order by default', async () => {
    renderMeetingTypesPage();

    const columnHeader = await screen.findByRole('columnheader', {
      name: 'Name',
    });
    expect(columnHeader).toHaveAttribute('aria-sort', 'ascending');

    const rows = screen.getAllByTestId(/^meeting-type-row-/);
    expect(rows.map((row) => row.getAttribute('data-testid'))).toEqual([
      'meeting-type-row-gospel',
      "meeting-type-row-Lord's Table",
      'meeting-type-row-Prayer',
    ]);
  });

  it('toggles name sort to descending and back to ascending on click', async () => {
    const user = userEvent.setup();
    renderMeetingTypesPage();

    const sortButton = await screen.findByRole('button', { name: 'Name' });
    const columnHeader = screen.getByRole('columnheader', { name: 'Name' });

    // Click to toggle to descending
    await user.click(sortButton);
    expect(columnHeader).toHaveAttribute('aria-sort', 'descending');

    let rows = screen.getAllByTestId(/^meeting-type-row-/);
    expect(rows.map((row) => row.getAttribute('data-testid'))).toEqual([
      'meeting-type-row-Prayer',
      "meeting-type-row-Lord's Table",
      'meeting-type-row-gospel',
    ]);

    // Click again to toggle back to ascending
    await user.click(sortButton);
    expect(columnHeader).toHaveAttribute('aria-sort', 'ascending');

    rows = screen.getAllByTestId(/^meeting-type-row-/);
    expect(rows.map((row) => row.getAttribute('data-testid'))).toEqual([
      'meeting-type-row-gospel',
      "meeting-type-row-Lord's Table",
      'meeting-type-row-Prayer',
    ]);
  });
});
