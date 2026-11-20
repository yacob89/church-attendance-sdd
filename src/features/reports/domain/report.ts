import {
  filterMeetings,
  type AttendanceMode,
  type MeetingRecord,
} from '@/features/meetings/domain/meeting';
import {
  countByGender,
  type SaintRecord,
} from '@/features/saints/domain/saint';

export type MeetingAttendanceCounts = {
  brothers: number;
  sisters: number;
  notSpecified: number;
  total: number;
};

export type ReportMeeting = MeetingRecord & {
  presentSaintIds: string[];
  counts: MeetingAttendanceCounts;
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
  mode: AttendanceMode;
  brothers: number;
  sisters: number;
  notSpecified: number;
  total: number;
  presentCount: number;
  percentage: string;
};

export function deriveMeetingCounts(
  meeting: Pick<MeetingRecord, 'attendanceMode' | 'headcount'>,
  presentSaintIds: ReadonlyArray<string>,
  saintsById: ReadonlyMap<string, Pick<SaintRecord, 'gender'>>,
): MeetingAttendanceCounts {
  if (meeting.attendanceMode === 'HEADCOUNT') {
    if (!meeting.headcount) {
      return { brothers: 0, sisters: 0, notSpecified: 0, total: 0 };
    }

    return {
      brothers: meeting.headcount.brothers,
      sisters: meeting.headcount.sisters,
      notSpecified: 0,
      total: meeting.headcount.brothers + meeting.headcount.sisters,
    };
  }

  const presentSaints = presentSaintIds.map(
    (saintId) => saintsById.get(saintId) ?? { gender: null },
  );
  const byGender = countByGender(presentSaints);

  return {
    brothers: byGender.brothers,
    sisters: byGender.sisters,
    notSpecified: byGender.notSpecified,
    total: byGender.brothers + byGender.sisters + byGender.notSpecified,
  };
}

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

export function meetingAttendancePercentage(
  meeting: Pick<ReportMeeting, 'attendanceMode' | 'counts'>,
  activeCount: number,
): string {
  if (meeting.attendanceMode === 'HEADCOUNT') {
    return 'N/A';
  }

  return attendancePercentage(meeting.counts.total, activeCount);
}

export function averageAttendancePercentage(
  meetings: ReportMeeting[],
  activeCount: number,
): string {
  const namedRecorded = meetings.filter(
    (meeting) => meeting.recorded && meeting.attendanceMode === 'NAMED',
  );

  if (activeCount <= 0 || namedRecorded.length === 0) {
    return 'N/A';
  }

  const present = namedRecorded.reduce(
    (total, meeting) => total + meeting.counts.total,
    0,
  );

  return `${((present / (namedRecorded.length * activeCount)) * 100).toFixed(1)}%`;
}

export function buildReport(
  meetings: ReportMeeting[],
  saints: SaintRecord[],
  filters: ReportFilters = {},
) {
  const saintsById = new Map(saints.map((saint) => [saint.id, saint]));
  const normalized = meetings.map((meeting) => ({
    ...meeting,
    counts: deriveMeetingCounts(meeting, meeting.presentSaintIds, saintsById),
  }));
  const filtered = filterMeetings(normalized, filters);
  const recorded = filtered.filter((meeting) => meeting.recorded);
  const activeCount = activeSaintCount(saints);
  const headcountRecordedCount = recorded.filter(
    (meeting) => meeting.attendanceMode === 'HEADCOUNT',
  ).length;

  return {
    filtered,
    recorded,
    activeCount,
    unrecordedCount: filtered.length - recorded.length,
    headcountRecordedCount,
    trend: recorded
      .map((meeting) => ({
        id: meeting.id,
        date: meeting.date,
        meetingTypeName: meeting.meetingTypeName ?? 'Unknown type',
        mode: meeting.attendanceMode,
        brothers: meeting.counts.brothers,
        sisters: meeting.counts.sisters,
        notSpecified: meeting.counts.notSpecified,
        total: meeting.counts.total,
        presentCount: meeting.counts.total,
        percentage: meetingAttendancePercentage(meeting, activeCount),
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
        meeting.recorded &&
        meeting.attendanceMode === 'NAMED' &&
        meeting.presentSaintIds.includes(saintId),
    )
    .sort((left, right) => right.date.localeCompare(left.date));

  return { meetings: attended, count: attended.length };
}
