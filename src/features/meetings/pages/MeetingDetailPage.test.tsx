import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { fetchAuthSession } from 'aws-amplify/auth';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttendanceSnapshot } from '@/features/attendance/domain/attendance';
import type { SaintRecord } from '@/features/saints/domain/saint';
import type { MeetingRecord } from '../domain/meeting';
import { MeetingDetailPage } from './MeetingDetailPage';

const namedMeeting: MeetingRecord = {
  id: 'meeting-1',
  meetingTypeId: 'type-1',
  meetingTypeName: 'Prayer',
  meetingTypeActive: true,
  date: '2026-04-05',
  notes: 'Evening gathering',
  attendanceMode: 'NAMED',
  recorded: true,
  presentCount: 1,
  headcount: null,
};

let currentMeeting: MeetingRecord = namedMeeting;

const mockSnapshot: AttendanceSnapshot = {
  meetingId: 'meeting-1',
  presentSaintIds: ['saint-1'],
  recorded: true,
};

const mockSaints: SaintRecord[] = [
  {
    id: 'saint-1',
    firstName: 'Ada',
    lastName: 'Lovelace',
    gender: 'FEMALE',
    username: null,
    email: null,
    phone: null,
    isActive: true,
    tags: [],
  },
];

vi.mock('aws-amplify/auth', () => ({
  fetchAuthSession: vi.fn(),
}));

vi.mock('../hooks/useMeetings', () => ({
  useMeeting: () => ({
    data: currentMeeting,
    isLoading: false,
    isError: false,
    error: null,
  }),
  useCreateMeeting: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateMeeting: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteMeeting: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/features/meeting-types/hooks/useMeetingTypes', () => ({
  useMeetingTypes: () => ({ data: [] }),
}));

vi.mock('@/features/saints/hooks/useSaints', () => ({
  useSaints: () => ({ data: mockSaints }),
}));

vi.mock('@/features/attendance/hooks/useAttendance', () => ({
  useAttendance: () => ({ data: mockSnapshot, isLoading: false }),
}));

const fetchAuthSessionMock = vi.mocked(fetchAuthSession);

function renderDetailForRole(groups: string[]) {
  fetchAuthSessionMock.mockResolvedValue({
    tokens: { accessToken: { payload: { 'cognito:groups': groups } } },
  } as unknown as Awaited<ReturnType<typeof fetchAuthSession>>);

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/meetings/meeting-1']}>
        <Routes>
          <Route path="/meetings/:id" element={<MeetingDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('MeetingDetailPage roles and modes', () => {
  beforeEach(() => {
    currentMeeting = namedMeeting;
    fetchAuthSessionMock.mockReset();
  });

  it('shows admin controls, check-in link, and present list for ADMIN', async () => {
    renderDetailForRole(['ADMIN']);

    const checkInLink = await screen.findByTestId('open-check-in');
    expect(checkInLink).toHaveAttribute('href', '/meetings/meeting-1/check-in');
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
    expect(screen.getByTestId('present-saint-Ada Lovelace')).toBeInTheDocument();
  });

  it('shows check-in link and present list without admin edit/delete for OPERATOR', async () => {
    renderDetailForRole(['OPERATOR']);

    const checkInLink = await screen.findByTestId('open-check-in');
    expect(checkInLink).toHaveAttribute('href', '/meetings/meeting-1/check-in');
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Delete' }),
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('present-saint-Ada Lovelace')).toBeInTheDocument();
  });

  it('shows read-only present list without check-in link or admin controls for VIEWER', async () => {
    renderDetailForRole(['VIEWER']);

    expect(
      await screen.findByTestId('present-saint-Ada Lovelace'),
    ).toBeInTheDocument();
    expect(screen.getByTestId('attendance-status')).toHaveTextContent(
      'Recorded · 1 present',
    );
    expect(screen.queryByTestId('open-check-in')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Delete' }),
    ).not.toBeInTheDocument();
  });

  it('shows brothers, sisters, total, and no saint list for a recorded headcount meeting', async () => {
    currentMeeting = {
      ...namedMeeting,
      attendanceMode: 'HEADCOUNT',
      recorded: true,
      presentCount: 75,
      headcount: {
        brothers: 34,
        sisters: 41,
        total: 75,
        confirmedByName: 'operator@example.com',
        confirmedAt: '2026-04-05T11:00:00.000Z',
      },
    };

    renderDetailForRole(['VIEWER']);

    expect(await screen.findByTestId('attendance-status')).toHaveTextContent(
      'Recorded · 75 total',
    );
    expect(screen.getByTestId('detail-headcount-brothers')).toHaveTextContent(
      '34',
    );
    expect(screen.getByTestId('detail-headcount-sisters')).toHaveTextContent(
      '41',
    );
    expect(screen.getByTestId('detail-headcount-total')).toHaveTextContent(
      '75',
    );
    expect(screen.getByText(/operator@example\.com/)).toBeInTheDocument();
    expect(
      screen.queryByTestId('attendance-present-list'),
    ).not.toBeInTheDocument();
    expect(screen.queryByTestId('open-check-in')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Edit' }),
    ).not.toBeInTheDocument();
  });

  it('shows check-in link for OPERATOR on an unrecorded headcount meeting and supports confirmed zero', async () => {
    currentMeeting = {
      ...namedMeeting,
      attendanceMode: 'HEADCOUNT',
      recorded: false,
      presentCount: 0,
      headcount: null,
    };

    const { unmount } = renderDetailForRole(['OPERATOR']);

    const checkInLink = await screen.findByTestId('open-check-in');
    expect(checkInLink).toHaveTextContent('Record headcount');
    expect(screen.getByTestId('attendance-status')).toHaveTextContent(
      'Not recorded',
    );
    expect(
      screen.queryByTestId('attendance-present-list'),
    ).not.toBeInTheDocument();
    unmount();

    currentMeeting = {
      ...namedMeeting,
      attendanceMode: 'HEADCOUNT',
      recorded: true,
      presentCount: 0,
      headcount: {
        brothers: 0,
        sisters: 0,
        total: 0,
        confirmedByName: 'operator@example.com',
        confirmedAt: '2026-04-05T11:00:00.000Z',
      },
    };

    renderDetailForRole(['ADMIN']);
    expect(await screen.findByTestId('attendance-status')).toHaveTextContent(
      'Recorded · 0 total',
    );
    expect(screen.getByTestId('detail-headcount-total')).toHaveTextContent('0');
  });
});
