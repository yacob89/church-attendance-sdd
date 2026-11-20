import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { SaintRecord } from '@/features/saints/domain/saint';
import type { ReportMeeting } from '../domain/report';
import { ReportsPage } from './ReportsPage';

const saints: SaintRecord[] = [
  {
    id: 's1',
    firstName: 'Paul',
    lastName: 'Tarsus',
    gender: 'MALE',
    username: null,
    email: null,
    phone: null,
    isActive: true,
    tags: [],
  },
  {
    id: 's2',
    firstName: 'Ada',
    lastName: 'Lovelace',
    gender: 'FEMALE',
    username: null,
    email: null,
    phone: null,
    isActive: true,
    tags: [],
  },
  {
    id: 's3',
    firstName: 'Legacy',
    lastName: 'Member',
    gender: null,
    username: null,
    email: null,
    phone: null,
    isActive: true,
    tags: [],
  },
];

const meetings: ReportMeeting[] = [
  {
    id: 'm-named',
    meetingTypeId: 'type-1',
    meetingTypeName: 'Prayer',
    meetingTypeActive: true,
    date: '2026-01-10',
    notes: null,
    attendanceMode: 'NAMED',
    recorded: true,
    presentCount: 2,
    headcount: null,
    presentSaintIds: ['s1', 's3'],
    counts: { brothers: 1, sisters: 0, notSpecified: 1, total: 2 },
  },
  {
    id: 'm-headcount',
    meetingTypeId: 'type-1',
    meetingTypeName: 'Conference',
    meetingTypeActive: true,
    date: '2026-01-20',
    notes: null,
    attendanceMode: 'HEADCOUNT',
    recorded: true,
    presentCount: 95,
    headcount: {
      brothers: 40,
      sisters: 55,
      total: 95,
      confirmedByName: 'operator@example.com',
      confirmedAt: '2026-01-20T10:00:00.000Z',
    },
    presentSaintIds: [],
    counts: { brothers: 40, sisters: 55, notSpecified: 0, total: 95 },
  },
];

vi.mock('../hooks/useReports', () => ({
  useReports: () => ({
    data: { meetings, saints },
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('@/features/meeting-types/hooks/useMeetingTypes', () => ({
  useMeetingTypes: () => ({ data: [] }),
}));

describe('ReportsPage and MeetingReportDialog', () => {
  it('shows brothers, sisters, total, mode, N/A for headcount, excludes headcount from average, and omits saint list in headcount dialog', async () => {
    const user = userEvent.setup();
    render(<ReportsPage />);

    // Average uses only the named meeting (2/3 = 66.7%), excluding the 95-person headcount meeting
    expect(screen.getByTestId('report-active-saints')).toHaveTextContent('3');
    expect(screen.getByTestId('report-recorded-count')).toHaveTextContent('2');
    expect(screen.getByTestId('report-average')).toHaveTextContent('66.7%');

    const trendNamed = screen.getByTestId('reports-trend-row-2026-01-10');
    expect(trendNamed).toHaveTextContent('Named');
    expect(trendNamed).toHaveTextContent('66.7%');

    const trendHc = screen.getByTestId('reports-trend-row-2026-01-20');
    expect(trendHc).toHaveTextContent('Headcount');
    expect(trendHc).toHaveTextContent('40');
    expect(trendHc).toHaveTextContent('55');
    expect(trendHc).toHaveTextContent('95');
    expect(trendHc).toHaveTextContent('N/A');

    // Open named meeting report dialog -> shows breakdown including Not specified + saint list
    await user.click(
      screen.getByRole('button', { name: 'View report for Jan 10, 2026' }),
    );
    expect(await screen.findByTestId('meeting-report-brothers')).toHaveTextContent('1');
    expect(screen.getByTestId('meeting-report-sisters')).toHaveTextContent('0');
    expect(screen.getByTestId('meeting-report-not-specified')).toHaveTextContent('1');
    expect(screen.getByTestId('meeting-report-total')).toHaveTextContent('2');
    expect(screen.getByTestId('meeting-report-percentage')).toHaveTextContent('66.7%');
    expect(screen.getByTestId('meeting-report-saint-list')).toBeInTheDocument();
    expect(
      screen.getByTestId('meeting-report-present-Paul Tarsus'),
    ).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: 'Close' })[0]!);

    // Open headcount meeting report dialog -> shows brothers/sisters/total + N/A, no saint list
    await user.click(
      screen.getByRole('button', { name: 'View report for Jan 20, 2026' }),
    );
    expect(await screen.findByTestId('meeting-report-brothers')).toHaveTextContent('40');
    expect(screen.getByTestId('meeting-report-sisters')).toHaveTextContent('55');
    expect(screen.getByTestId('meeting-report-total')).toHaveTextContent('95');
    expect(screen.getByTestId('meeting-report-percentage')).toHaveTextContent('N/A');
    expect(
      screen.queryByTestId('meeting-report-saint-list'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId('meeting-report-not-specified'),
    ).not.toBeInTheDocument();
  });
});
