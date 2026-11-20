import { format, parseISO } from 'date-fns';
import { z } from 'zod';
import { compareTextInsensitive, type SortDirection } from '@/shared/lib/sort';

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

export const ATTENDANCE_MODES = ['NAMED', 'HEADCOUNT'] as const;
export type AttendanceMode = (typeof ATTENDANCE_MODES)[number];

export const ATTENDANCE_MODE_LABELS: Record<AttendanceMode, string> = {
  NAMED: 'Named',
  HEADCOUNT: 'Headcount',
};

export function attendanceModeLabel(mode: AttendanceMode): string {
  return ATTENDANCE_MODE_LABELS[mode];
}

export function normalizeAttendanceMode(
  mode: AttendanceMode | null | undefined,
): AttendanceMode {
  return mode === 'HEADCOUNT' ? 'HEADCOUNT' : 'NAMED';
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
  attendanceMode: z.enum(ATTENDANCE_MODES).default('NAMED'),
});

export type MeetingInput = z.input<typeof meetingInputSchema>;
export type ParsedMeetingInput = z.output<typeof meetingInputSchema>;

export type MeetingHeadcountSummary = {
  brothers: number;
  sisters: number;
  total: number;
  confirmedByName: string;
  confirmedAt: string;
};

export type MeetingRecord = {
  id: string;
  meetingTypeId: string;
  meetingTypeName: string | null;
  meetingTypeActive: boolean;
  date: string;
  notes: string | null;
  attendanceMode: AttendanceMode;
  recorded: boolean;
  presentCount: number;
  headcount: MeetingHeadcountSummary | null;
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

export function sortMeetings<T extends MeetingRecord>(
  meetings: readonly T[],
  direction: SortDirection = 'desc',
): T[] {
  const multiplier = direction === 'asc' ? 1 : -1;

  return [...meetings].sort((left, right) => {
    const byDate = left.date.localeCompare(right.date);
    if (byDate !== 0) {
      return byDate * multiplier;
    }

    const leftType = left.meetingTypeName ?? '';
    const rightType = right.meetingTypeName ?? '';
    const byType = compareTextInsensitive(leftType, rightType);
    if (byType !== 0) {
      return byType;
    }

    const byExactType = leftType.localeCompare(rightType);
    if (byExactType !== 0) {
      return byExactType;
    }

    return left.id.localeCompare(right.id);
  });
}

