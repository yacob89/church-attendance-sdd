import {
  filterMeetings,
  type MeetingRecord,
} from '@/features/meetings/domain/meeting';
import type { SaintRecord } from '@/features/saints/domain/saint';

export type ReportMeeting = MeetingRecord & {
  presentSaintIds: string[];
};

export type ReportFilters = {
  meetingTypeId?: string;
  from?: string;
  to?: string;
};

export type TrendRow = {
  id: string;
  date: string;
  meetingTypeName: string;
  presentCount: number;
  percentage: string;
};

export function activeSaintCount(saints: SaintRecord[]): number {
  return saints.filter((saint) => saint.isActive).length;
}

export function attendancePercentage(
  presentCount: number,
  activeCount: number,
): string {
  if (activeCount <= 0) {
    return 'N/A';
  }

  return `${((presentCount / activeCount) * 100).toFixed(1)}%`;
}

export function averageAttendancePercentage(
  meetings: ReportMeeting[],
  activeCount: number,
): string {
  if (activeCount <= 0 || meetings.length === 0) {
    return 'N/A';
  }

  const present = meetings.reduce(
    (total, meeting) => total + meeting.presentSaintIds.length,
    0,
  );

  return `${((present / (meetings.length * activeCount)) * 100).toFixed(1)}%`;
}

export function buildReport(
  meetings: ReportMeeting[],
  saints: SaintRecord[],
  filters: ReportFilters = {},
) {
  const filtered = filterMeetings(meetings, filters);
  const recorded = filtered.filter((meeting) => meeting.recorded);
  const activeCount = activeSaintCount(saints);

  return {
    filtered,
    recorded,
    activeCount,
    unrecordedCount: filtered.length - recorded.length,
    trend: recorded
      .map((meeting) => ({
        id: meeting.id,
        date: meeting.date,
        meetingTypeName: meeting.meetingTypeName ?? 'Unknown type',
        presentCount: meeting.presentSaintIds.length,
        percentage: attendancePercentage(
          meeting.presentSaintIds.length,
          activeCount,
        ),
      }))
      .sort((left, right) => left.date.localeCompare(right.date)),
  };
}

export function perSaintHistory(
  meetings: ReportMeeting[],
  saintId: string,
): { meetings: ReportMeeting[]; count: number } {
  const attended = meetings
    .filter(
      (meeting) =>
        meeting.recorded && meeting.presentSaintIds.includes(saintId),
    )
    .sort((left, right) => right.date.localeCompare(left.date));

  return { meetings: attended, count: attended.length };
}
