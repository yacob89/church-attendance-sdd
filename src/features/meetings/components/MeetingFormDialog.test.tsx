import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MeetingTypeRecord } from '@/features/meeting-types/domain/meetingType';
import { MODE_CHANGE_BLOCKED_MESSAGE } from '../api/meetingRepository';
import type { MeetingRecord } from '../domain/meeting';
import { MeetingFormDialog } from './MeetingFormDialog';

const mockCreateMutateAsync = vi.fn();
const mockUpdateMutateAsync = vi.fn();

vi.mock('../hooks/useMeetings', () => ({
  useCreateMeeting: () => ({
    mutateAsync: mockCreateMutateAsync,
    isPending: false,
  }),
  useUpdateMeeting: () => ({
    mutateAsync: mockUpdateMutateAsync,
    isPending: false,
  }),
}));

const meetingTypes: MeetingTypeRecord[] = [
  {
    id: 'type-1',
    name: 'Sunday Service',
    nameKey: 'sunday service',
    description: null,
    isActive: true,
  },
];

describe('MeetingFormDialog', () => {
  beforeEach(() => {
    mockCreateMutateAsync.mockReset();
    mockUpdateMutateAsync.mockReset();
    if (!Element.prototype.hasPointerCapture) {
      Element.prototype.hasPointerCapture = () => false;
    }
    if (!Element.prototype.setPointerCapture) {
      Element.prototype.setPointerCapture = () => undefined;
    }
    if (!Element.prototype.releasePointerCapture) {
      Element.prototype.releasePointerCapture = () => undefined;
    }
    if (!Element.prototype.scrollIntoView) {
      Element.prototype.scrollIntoView = () => undefined;
    }
  });

  it('defaults attendance mode to Named and lets admins create a Headcount meeting', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    mockCreateMutateAsync.mockResolvedValue({});

    render(
      <MeetingFormDialog
        open
        onOpenChange={onOpenChange}
        meetingTypes={meetingTypes}
      />,
    );

    const namedRadio = screen.getByRole('radio', { name: /Named/i });
    const headcountRadio = screen.getByRole('radio', { name: /Headcount/i });

    expect(namedRadio).toBeChecked();
    expect(headcountRadio).not.toBeChecked();

    // Select meeting type and switch to Headcount
    await user.click(screen.getByRole('combobox', { name: 'Meeting type' }));
    await user.click(
      await screen.findByRole('option', { name: 'Sunday Service' }),
    );
    await user.click(headcountRadio);
    expect(headcountRadio).toBeChecked();

    await user.click(screen.getByRole('button', { name: 'Save meeting' }));

    await waitFor(() => {
      expect(mockCreateMutateAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          meetingTypeId: 'type-1',
          attendanceMode: 'HEADCOUNT',
        }),
      );
    });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows the clear-first message and keeps the dialog open when a mode change is rejected', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    mockUpdateMutateAsync.mockRejectedValue(
      new Error(MODE_CHANGE_BLOCKED_MESSAGE),
    );

    const recordedMeeting: MeetingRecord = {
      id: 'meeting-1',
      meetingTypeId: 'type-1',
      meetingTypeName: 'Sunday Service',
      meetingTypeActive: true,
      date: '2026-04-05',
      notes: null,
      attendanceMode: 'NAMED',
      recorded: true,
      presentCount: 3,
      headcount: null,
    };

    render(
      <MeetingFormDialog
        open
        onOpenChange={onOpenChange}
        meeting={recordedMeeting}
        meetingTypes={meetingTypes}
      />,
    );

    expect(screen.getByRole('radio', { name: /Named/i })).toBeChecked();
    await user.click(screen.getByRole('radio', { name: /Headcount/i }));
    await user.click(screen.getByRole('button', { name: 'Save meeting' }));

    expect(
      await screen.findByText(MODE_CHANGE_BLOCKED_MESSAGE),
    ).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});
