import { format, parseISO } from 'date-fns';
import { z } from 'zod';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

export const meetingInputSchema = z.object({
  meetingTypeId: z.string().trim().min(1, 'Meeting type is required.'),
  date: z
    .string()
    .trim()
    .refine(isIsoDate, 'A valid meeting date is required.'),
  notes: z
    .string()
    .trim()
    .max(500, 'Notes must be 500 characters or fewer.')
    .optional(),
});

export type MeetingInput = z.infer<typeof meetingInputSchema>;

export type MeetingRecord = {
  id: string;
  meetingTypeId: string;
  meetingTypeName: string | null;
  meetingTypeActive: boolean;
  date: string;
  notes: string | null;
  attendanceRecordedAt: string | null;
  recorded: boolean;
  presentCount: number;
};

export function normalizeMeetingNotes(notes: string | undefined): string | null {
  const trimmed = notes?.trim();
  return trimmed ? trimmed : null;
}

export function formatMeetingDate(date: string): string {
  return format(parseISO(date), 'PP');
}

export function filterMeetings<T extends MeetingRecord>(
  meetings: T[],
  filters: { meetingTypeId?: string; from?: string; to?: string } = {},
): T[] {
  return meetings.filter((meeting) => {
    if (filters.meetingTypeId && meeting.meetingTypeId !== filters.meetingTypeId) {
      return false;
    }

    if (filters.from && meeting.date < filters.from) {
      return false;
    }

    if (filters.to && meeting.date > filters.to) {
      return false;
    }

    return true;
  });
}
