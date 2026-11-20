import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fetchAuthSession } from 'aws-amplify/auth';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MeetingRecord } from '../domain/meeting';
import { MeetingsPage } from './MeetingsPage';

const mockMeetings: MeetingRecord[] = [
  {
    id: 'm-named',
    meetingTypeId: 'type-1',
    meetingTypeName: 'Prayer',
    meetingTypeActive: true,
    date: '2026-04-05',
    notes: 'Regular prayer',
    attendanceMode: 'NAMED',
    recorded: true,
    presentCount: 12,
    headcount: null,
  },
  {
    id: 'm-hc-recorded',
    meetingTypeId: 'type-1',
    meetingTypeName: 'Conference',
    meetingTypeActive: true,
    date: '2026-04-12',
    notes: 'Large conference',
    attendanceMode: 'HEADCOUNT',
    recorded: true,
    presentCount: 85,
    headcount: {
      brothers: 40,
      sisters: 45,
      total: 85,
      confirmedByName: 'operator@example.com',
      confirmedAt: '2026-04-12T10:00:00.000Z',
    },
  },
  {
    id: 'm-hc-zero',
    meetingTypeId: 'type-1',
    meetingTypeName: 'Outreach',
    meetingTypeActive: true,
    date: '2026-04-15',
    notes: null,
    attendanceMode: 'HEADCOUNT',
    recorded: true,
    presentCount: 0,
    headcount: {
      brothers: 0,
      sisters: 0,
      total: 0,
      confirmedByName: 'admin@example.com',
      confirmedAt: '2026-04-15T10:00:00.000Z',
    },
  },
  {
    id: 'm-hc-unrecorded',
    meetingTypeId: 'type-1',
    meetingTypeName: 'Gospel',
    meetingTypeActive: true,
    date: '2026-04-20',
    notes: null,
    attendanceMode: 'HEADCOUNT',
    recorded: false,
    presentCount: 0,
    headcount: null,
  },
];

vi.mock('aws-amplify/auth', () => ({
  fetchAuthSession: vi.fn(),
}));

vi.mock('../hooks/useMeetings', () => ({
  useMeetings: () => ({
    data: mockMeetings,
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
  useCreateMeeting: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateMeeting: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteMeeting: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/features/meeting-types/hooks/useMeetingTypes', () => ({
  useMeetingTypes: () => ({ data: [] }),
}));

const fetchAuthSessionMock = vi.mocked(fetchAuthSession);

function renderMeetingsForRole(groups: string[]) {
  fetchAuthSessionMock.mockResolvedValue({
    tokens: { accessToken: { payload: { 'cognito:groups': groups } } },
  } as unknown as Awaited<ReturnType<typeof fetchAuthSession>>);

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <MeetingsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('MeetingsPage', () => {
  beforeEach(() => {
    fetchAuthSessionMock.mockReset();
  });

  it('shows named and headcount meetings with brothers, sisters, total, and recorded status', async () => {
    renderMeetingsForRole(['ADMIN']);

    const namedRow = await screen.findByTestId('meeting-row-2026-04-05-Prayer');
    expect(namedRow).toHaveTextContent('Named');
    expect(namedRow).toHaveTextContent('Recorded · 12 present');

    const hcRecordedRow = screen.getByTestId(
      'meeting-row-2026-04-12-Conference',
    );
    expect(hcRecordedRow).toHaveTextContent('Headcount');
    expect(hcRecordedRow).toHaveTextContent('Recorded · 85 total');
    expect(hcRecordedRow).toHaveTextContent('40 brothers · 45 sisters');

    const hcZeroRow = screen.getByTestId('meeting-row-2026-04-15-Outreach');
    expect(hcZeroRow).toHaveTextContent('Recorded · 0 total');
    expect(hcZeroRow).toHaveTextContent('0 brothers · 0 sisters');

    const hcUnrecordedRow = screen.getByTestId('meeting-row-2026-04-20-Gospel');
    expect(hcUnrecordedRow).toHaveTextContent('Headcount');
    expect(hcUnrecordedRow).toHaveTextContent('Not recorded');

    expect(await screen.findByTestId('create-meeting')).toBeInTheDocument();
  });

  it('hides admin controls for VIEWER while displaying both meeting modes', async () => {
    renderMeetingsForRole(['VIEWER']);

    expect(
      await screen.findByTestId('meeting-row-2026-04-12-Conference'),
    ).toHaveTextContent('Recorded · 85 total');
    expect(screen.queryByTestId('create-meeting')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Edit/ })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /^Delete/ }),
    ).not.toBeInTheDocument();
  });

  it('renders meetings with most recent date first by default', async () => {
    renderMeetingsForRole(['ADMIN']);

    const columnHeader = await screen.findByRole('columnheader', {
      name: 'Date',
    });
    expect(columnHeader).toHaveAttribute('aria-sort', 'descending');

    const rows = screen.getAllByTestId(/^meeting-row-/);
    expect(rows.map((row) => row.getAttribute('data-testid'))).toEqual([
      'meeting-row-2026-04-20-Gospel',
      'meeting-row-2026-04-15-Outreach',
      'meeting-row-2026-04-12-Conference',
      'meeting-row-2026-04-05-Prayer',
    ]);
  });

  it('toggles date sort to oldest first and back to newest first on click', async () => {
    const user = userEvent.setup();
    renderMeetingsForRole(['ADMIN']);

    const sortButton = await screen.findByRole('button', { name: 'Date' });
    const columnHeader = screen.getByRole('columnheader', { name: 'Date' });

    // Click to toggle to ascending (oldest first)
    await user.click(sortButton);
    expect(columnHeader).toHaveAttribute('aria-sort', 'ascending');

    let rows = screen.getAllByTestId(/^meeting-row-/);
    expect(rows.map((row) => row.getAttribute('data-testid'))).toEqual([
      'meeting-row-2026-04-05-Prayer',
      'meeting-row-2026-04-12-Conference',
      'meeting-row-2026-04-15-Outreach',
      'meeting-row-2026-04-20-Gospel',
    ]);

    // Click again to toggle back to descending (most recent first)
    await user.click(sortButton);
    expect(columnHeader).toHaveAttribute('aria-sort', 'descending');

    rows = screen.getAllByTestId(/^meeting-row-/);
    expect(rows.map((row) => row.getAttribute('data-testid'))).toEqual([
      'meeting-row-2026-04-20-Gospel',
      'meeting-row-2026-04-15-Outreach',
      'meeting-row-2026-04-12-Conference',
      'meeting-row-2026-04-05-Prayer',
    ]);
  });

  it('composes sort direction with filters and preserves sort direction on Clear filters', async () => {
    const user = userEvent.setup();
    renderMeetingsForRole(['ADMIN']);

    const sortButton = await screen.findByRole('button', { name: 'Date' });
    const columnHeader = screen.getByRole('columnheader', { name: 'Date' });

    // Toggle to ascending (oldest first)
    await user.click(sortButton);
    expect(columnHeader).toHaveAttribute('aria-sort', 'ascending');

    // Filter from 2026-04-10
    const fromInput = screen.getByLabelText('From');
    await user.type(fromInput, '2026-04-10');

    let rows = screen.getAllByTestId(/^meeting-row-/);
    expect(rows.map((row) => row.getAttribute('data-testid'))).toEqual([
      'meeting-row-2026-04-12-Conference',
      'meeting-row-2026-04-15-Outreach',
      'meeting-row-2026-04-20-Gospel',
    ]);

    // Clear filters
    const clearButton = screen.getByRole('button', { name: 'Clear filters' });
    await user.click(clearButton);

    // Verify sort direction is still ascending and all rows are restored ascending
    expect(columnHeader).toHaveAttribute('aria-sort', 'ascending');
    rows = screen.getAllByTestId(/^meeting-row-/);
    expect(rows.map((row) => row.getAttribute('data-testid'))).toEqual([
      'meeting-row-2026-04-05-Prayer',
      'meeting-row-2026-04-12-Conference',
      'meeting-row-2026-04-15-Outreach',
      'meeting-row-2026-04-20-Gospel',
    ]);
  });
});
