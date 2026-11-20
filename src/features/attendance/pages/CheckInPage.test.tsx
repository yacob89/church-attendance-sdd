import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fetchAuthSession } from 'aws-amplify/auth';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MeetingRecord } from '@/features/meetings/domain/meeting';
import type { SaintRecord } from '@/features/saints/domain/saint';
import type { TagRecord } from '@/features/tags/domain/tag';
import { CLEAR_SEARCH_PREF_KEY } from '../sync/preferences';
import type { HeadcountRecord } from '../domain/headcount';
import type { HeadcountChangeEvent } from '../sync/headcountRealtime';
import { CheckInPage } from './CheckInPage';

const defaultNamedMeeting: MeetingRecord = {
  id: 'meeting-1',
  meetingTypeId: 'type-1',
  meetingTypeName: 'Lord’s Table',
  meetingTypeActive: true,
  date: '2026-04-05',
  notes: null,
  attendanceMode: 'NAMED',
  recorded: false,
  presentCount: 0,
  headcount: null,
};

let currentMeeting: MeetingRecord = defaultNamedMeeting;

const mockSaints: SaintRecord[] = [
  {
    id: 'saint-1',
    firstName: 'Ada',
    lastName: 'Lovelace',
    gender: 'FEMALE',
    username: 'ada',
    email: null,
    phone: null,
    isActive: true,
    tags: [],
  },
  {
    id: 'saint-2',
    firstName: 'Paul',
    lastName: 'Tarsus',
    gender: 'MALE',
    username: 'paul',
    email: null,
    phone: null,
    isActive: true,
    tags: [],
  },
  {
    id: 'saint-3',
    firstName: 'Legacy',
    lastName: 'Member',
    gender: null,
    username: 'legacy',
    email: null,
    phone: null,
    isActive: true,
    tags: [],
  },
  {
    id: 'saint-archived',
    firstName: 'Archived',
    lastName: 'Saint',
    gender: 'MALE',
    username: null,
    email: null,
    phone: null,
    isActive: false,
    tags: [],
  },
];

const mockTags: TagRecord[] = [
  { id: 'tag-1', name: 'Visitor', nameKey: 'visitor', color: '#2563eb' },
];

const mockAttendanceRepo = {
  getForMeeting: vi.fn(),
  mark: vi.fn(),
  unmark: vi.fn(),
};

const mockHeadcountRepo = {
  get: vi.fn(),
  confirm: vi.fn(),
};

let headcountSubListener: ((event: HeadcountChangeEvent) => void) | undefined;

const mockSaintCreate = vi.fn();

vi.mock('aws-amplify/auth', () => ({
  fetchAuthSession: vi.fn(),
}));

vi.mock('@/features/meetings/hooks/useMeetings', async () => {
  const actual = await vi.importActual<
    typeof import('@/features/meetings/hooks/useMeetings')
  >('@/features/meetings/hooks/useMeetings');
  return {
    ...actual,
    useMeeting: () => ({
      data: currentMeeting,
      isLoading: false,
      isError: false,
      error: null,
    }),
  };
});

vi.mock('@/features/saints/hooks/useSaints', async () => {
  const actual = await vi.importActual<
    typeof import('@/features/saints/hooks/useSaints')
  >('@/features/saints/hooks/useSaints');
  const { useQuery } = await import('@tanstack/react-query');
  return {
    ...actual,
    useSaints: () =>
      useQuery({
        queryKey: actual.saintsQueryKey,
        queryFn: async () => mockSaints,
      }),
  };
});

vi.mock('@/features/saints/api', () => ({
  saintRepository: {
    create: (...args: unknown[]) => mockSaintCreate(...args),
  },
}));

vi.mock('@/features/tags/hooks/useTags', () => ({
  useTags: () => ({ data: mockTags }),
}));

vi.mock('../api', () => ({
  attendanceRepository: {
    getForMeeting: (...args: unknown[]) =>
      mockAttendanceRepo.getForMeeting(...args),
    mark: (...args: unknown[]) => mockAttendanceRepo.mark(...args),
    unmark: (...args: unknown[]) => mockAttendanceRepo.unmark(...args),
  },
  headcountRepository: {
    get: (...args: unknown[]) => mockHeadcountRepo.get(...args),
    confirm: (...args: unknown[]) => mockHeadcountRepo.confirm(...args),
  },
}));

vi.mock('../sync/realtimeSync', async () => {
  const actual = await vi.importActual<typeof import('../sync/realtimeSync')>(
    '../sync/realtimeSync',
  );
  return {
    ...actual,
    createAmplifyAttendanceSubscriptionSource: () => ({
      subscribe: () => () => undefined,
    }),
  };
});

vi.mock('../sync/headcountRealtime', async () => {
  const actual = await vi.importActual<
    typeof import('../sync/headcountRealtime')
  >('../sync/headcountRealtime');
  return {
    ...actual,
    createAmplifyHeadcountSubscriptionSource: () => ({
      subscribe: (
        _meetingId: string,
        onEvent: (event: HeadcountChangeEvent) => void,
      ) => {
        headcountSubListener = onEvent;
        return () => {
          headcountSubListener = undefined;
        };
      },
    }),
  };
});

const fetchAuthSessionMock = vi.mocked(fetchAuthSession);

function setRole(groups: string[]) {
  fetchAuthSessionMock.mockResolvedValue({
    tokens: { accessToken: { payload: { 'cognito:groups': groups } } },
  } as unknown as Awaited<ReturnType<typeof fetchAuthSession>>);
}

function renderCheckIn() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/meetings/meeting-1/check-in']}>
        <Routes>
          <Route path="/meetings/:id/check-in" element={<CheckInPage />} />
          <Route path="/meetings/:id" element={<div>Meeting Detail</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('CheckInPage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    currentMeeting = defaultNamedMeeting;
    headcountSubListener = undefined;
    mockAttendanceRepo.getForMeeting.mockReset();
    mockAttendanceRepo.mark.mockReset();
    mockAttendanceRepo.unmark.mockReset();
    mockHeadcountRepo.get.mockReset();
    mockHeadcountRepo.confirm.mockReset();
    mockSaintCreate.mockReset();

    mockAttendanceRepo.getForMeeting.mockResolvedValue({
      meetingId: 'meeting-1',
      presentSaintIds: [],
      recorded: false,
    });
    mockAttendanceRepo.mark.mockResolvedValue(undefined);
    mockAttendanceRepo.unmark.mockResolvedValue(undefined);
    mockHeadcountRepo.get.mockResolvedValue(undefined);
    setRole(['OPERATOR']);
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it('denies access to VIEWER without rendering recording controls', async () => {
    setRole(['VIEWER']);
    renderCheckIn();

    expect(
      await screen.findByRole('heading', { name: 'Check-in not available' }),
    ).toBeInTheDocument();
    expect(screen.queryByTestId('checkin-search')).not.toBeInTheDocument();
    expect(screen.queryByTestId('checkin-saint-list')).not.toBeInTheDocument();
  });

  it('toggles whole rows, updates counter breakdown including not-specified, hides archived saints, and keeps row positions stable', async () => {
    const user = userEvent.setup();
    let resolveMark!: () => void;
    mockAttendanceRepo.mark.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          resolveMark = resolve;
        }),
    );

    renderCheckIn();

    const adaRow = await screen.findByTestId('checkin-row-Ada Lovelace');
    expect(adaRow).toHaveAttribute('aria-pressed', 'false');
    expect(
      screen.queryByTestId('checkin-row-Archived Saint'),
    ).not.toBeInTheDocument();

    // Mark Ada (Sister) -> pending, then confirmed
    await user.click(adaRow);
    expect(adaRow).toHaveAttribute('aria-pressed', 'true');
    expect(adaRow).toHaveAttribute('data-sync-status', 'pending');
    expect(screen.getByTestId('checkin-row-status-Ada Lovelace')).toHaveTextContent(
      'Pending',
    );
    expect(screen.getByTestId('checkin-sync-status')).toHaveTextContent(
      'Saving 1',
    );
    expect(screen.getByTestId('checkin-counter-total')).toHaveTextContent('1');
    expect(screen.getByTestId('checkin-counter-sisters')).toHaveTextContent('1');
    expect(screen.getByTestId('checkin-counter-brothers')).toHaveTextContent('0');
    expect(
      screen.getByTestId('checkin-counter-not-specified'),
    ).toHaveTextContent('0');

    // beforeunload warning active while unsaved
    const unloadEvent = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unloadEvent);
    expect(unloadEvent.defaultPrevented).toBe(true);

    await act(async () => {
      resolveMark();
    });

    await waitFor(() => {
      expect(adaRow).toHaveAttribute('data-sync-status', 'confirmed');
    });
    expect(screen.getByTestId('checkin-row-status-Ada Lovelace')).toHaveTextContent(
      'Saved',
    );
    expect(screen.getByTestId('checkin-sync-status')).toHaveTextContent('Saved');

    // Mark Paul (Brother) and Legacy (Not specified)
    await user.click(screen.getByTestId('checkin-row-Paul Tarsus'));
    await user.click(screen.getByTestId('checkin-row-Legacy Member'));

    expect(screen.getByTestId('checkin-counter-total')).toHaveTextContent('3');
    expect(screen.getByTestId('checkin-counter-brothers')).toHaveTextContent('1');
    expect(screen.getByTestId('checkin-counter-sisters')).toHaveTextContent('1');
    expect(
      screen.getByTestId('checkin-counter-not-specified'),
    ).toHaveTextContent('1');

    // Unmark Paul -> counts drop
    await user.click(screen.getByTestId('checkin-row-Paul Tarsus'));
    expect(screen.getByTestId('checkin-counter-total')).toHaveTextContent('2');
    expect(screen.getByTestId('checkin-counter-brothers')).toHaveTextContent('0');

    // Switch to Present filter -> only Ada and Legacy shown; tapping Ada keeps her visible in place
    await user.click(screen.getByTestId('checkin-filter-present'));
    expect(
      screen.queryByTestId('checkin-row-Paul Tarsus'),
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('checkin-row-Ada Lovelace')).toBeInTheDocument();

    await user.click(screen.getByTestId('checkin-row-Ada Lovelace'));
    expect(screen.getByTestId('checkin-row-Ada Lovelace')).toBeInTheDocument();
    expect(screen.getByTestId('checkin-row-Ada Lovelace')).toHaveAttribute(
      'aria-pressed',
      'false',
    );

    // Switch to Not marked -> Ada and Paul shown, Legacy hidden
    await user.click(screen.getByTestId('checkin-filter-not-marked'));
    expect(screen.getByTestId('checkin-row-Paul Tarsus')).toBeInTheDocument();
    expect(screen.getByTestId('checkin-row-Ada Lovelace')).toBeInTheDocument();
    expect(
      screen.queryByTestId('checkin-row-Legacy Member'),
    ).not.toBeInTheDocument();
  });

  it('shows unsaved count and escalation banner when a save fails', async () => {
    const user = userEvent.setup();
    mockAttendanceRepo.mark.mockRejectedValue(new Error('Network down'));

    renderCheckIn();

    const adaRow = await screen.findByTestId('checkin-row-Ada Lovelace');
    await user.click(adaRow);

    await waitFor(() => {
      expect(screen.getByTestId('checkin-sync-status')).toHaveTextContent(
        '1 unsaved',
      );
    });
    expect(screen.getByTestId('checkin-sync-escalation')).toBeVisible();
    expect(adaRow).toHaveAttribute('data-sync-status', 'failed');
  });

  it('persists the clear-search-after-tap setting and respects it on tap', async () => {
    const user = userEvent.setup();
    renderCheckIn();

    const search = await screen.findByTestId('checkin-search');
    const toggle = screen.getByTestId('clear-search-after-tap');
    expect(toggle).toBeChecked();

    // Default ON: typing then tapping clears search
    await user.type(search, 'Ada');
    await user.click(screen.getByTestId('checkin-row-Ada Lovelace'));
    expect(search).toHaveValue('');

    // Toggle OFF: persisted to localStorage and keeps search text on tap
    await user.click(toggle);
    expect(toggle).not.toBeChecked();
    expect(window.localStorage.getItem(CLEAR_SEARCH_PREF_KEY)).toBe('false');

    await user.type(search, 'Paul');
    await user.click(screen.getByTestId('checkin-row-Paul Tarsus'));
    expect(search).toHaveValue('Paul');
  });

  describe('headcount mode', () => {
    const headcountMeeting: MeetingRecord = {
      ...defaultNamedMeeting,
      attendanceMode: 'HEADCOUNT',
    };

    beforeEach(() => {
      currentMeeting = headcountMeeting;
    });

    it('renders two numeric-keypad fields with no saint list, shows unconfirmed state, validates invalid inputs, and confirms headcount', async () => {
      const user = userEvent.setup();
      const confirmedRecord: HeadcountRecord = {
        meetingId: 'meeting-1',
        brothers: 32,
        sisters: 41,
        total: 73,
        confirmedByName: 'operator@example.com',
        confirmedAt: '2026-04-05T10:30:00.000Z',
      };
      mockHeadcountRepo.confirm.mockResolvedValue(confirmedRecord);

      renderCheckIn();

      const brothersInput = await screen.findByTestId(
        'headcount-brothers-input',
      );
      const sistersInput = screen.getByTestId('headcount-sisters-input');
      const confirmBtn = screen.getByTestId('confirm-headcount');

      // Numeric keypad attributes and no saint list or marking UI
      expect(brothersInput).toHaveAttribute('inputmode', 'numeric');
      expect(sistersInput).toHaveAttribute('inputmode', 'numeric');
      expect(screen.queryByTestId('checkin-search')).not.toBeInTheDocument();
      expect(
        screen.queryByTestId('checkin-saint-list'),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByTestId('add-visitor-button'),
      ).not.toBeInTheDocument();

      // Clear unconfirmed state and disabled confirm when empty
      expect(
        screen.getByTestId('headcount-unconfirmed-state'),
      ).toBeInTheDocument();
      expect(screen.getByTestId('headcount-draft-status')).toHaveTextContent(
        'Not yet confirmed',
      );
      expect(confirmBtn).toBeDisabled();

      // Invalid values disable confirm and identify invalid fields
      await user.type(brothersInput, '-2');
      await user.type(sistersInput, '4.5');
      expect(brothersInput).toHaveAttribute('aria-invalid', 'true');
      expect(sistersInput).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByText('Must be 0 or more.')).toBeInTheDocument();
      expect(
        screen.getByText('Enter a whole number without decimals.'),
      ).toBeInTheDocument();
      expect(confirmBtn).toBeDisabled();

      await user.clear(brothersInput);
      await user.type(brothersInput, 'abc');
      expect(
        screen.getByText('Enter a whole number using digits only.'),
      ).toBeInTheDocument();
      expect(confirmBtn).toBeDisabled();

      // Valid input enables confirm and shows derived entry total
      await user.clear(brothersInput);
      await user.type(brothersInput, '32');
      await user.clear(sistersInput);
      await user.type(sistersInput, '41');
      expect(screen.getByTestId('headcount-entry-total')).toHaveTextContent(
        '73',
      );
      expect(confirmBtn).toBeEnabled();

      // Confirm saves and shows confirmed values + attribution, then disables Confirm
      await user.click(confirmBtn);
      expect(mockHeadcountRepo.confirm).toHaveBeenCalledWith('meeting-1', {
        brothers: 32,
        sisters: 41,
      });

      expect(await screen.findByTestId('confirmed-brothers')).toHaveTextContent(
        '32',
      );
      expect(screen.getByTestId('confirmed-sisters')).toHaveTextContent('41');
      expect(screen.getByTestId('confirmed-total')).toHaveTextContent('73');
      expect(screen.getByTestId('headcount-attribution')).toHaveTextContent(
        'operator@example.com',
      );
      expect(confirmBtn).toBeDisabled();
      expect(
        screen.getByTestId('headcount-nothing-to-confirm'),
      ).toBeInTheDocument();

      // Editing without confirming leaves confirmed values untouched
      await user.clear(sistersInput);
      await user.type(sistersInput, '45');
      expect(screen.getByTestId('confirmed-sisters')).toHaveTextContent('41');
      expect(screen.getByTestId('headcount-draft-status')).toHaveTextContent(
        'Not yet confirmed',
      );
      expect(confirmBtn).toBeEnabled();

      // Live update from another user updates confirmed section without overwriting local draft
      await act(async () => {
        headcountSubListener?.({
          type: 'upsert',
          headcount: {
            meetingId: 'meeting-1',
            brothers: 50,
            sisters: 60,
            total: 110,
            confirmedByName: 'admin@example.com',
            confirmedAt: '2026-04-05T10:35:00.000Z',
          },
        });
      });

      expect(screen.getByTestId('confirmed-total')).toHaveTextContent('110');
      expect(screen.getByTestId('headcount-attribution')).toHaveTextContent(
        'admin@example.com',
      );
      expect(brothersInput).toHaveValue('32');
      expect(sistersInput).toHaveValue('45');
    });

    it('denies access to VIEWER on headcount check-in route', async () => {
      setRole(['VIEWER']);
      renderCheckIn();

      expect(
        await screen.findByRole('heading', { name: 'Check-in not available' }),
      ).toBeInTheDocument();
      expect(
        screen.queryByTestId('headcount-brothers-input'),
      ).not.toBeInTheDocument();
    });
  });
});
