import { describe, expect, it } from 'vitest';
import type { SaintRecord } from '@/features/saints/domain/saint';
import {
  activeSaintCount,
  attendancePercentage,
  averageAttendancePercentage,
  buildReport,
  perSaintHistory,
  type ReportMeeting,
} from './report';

function meeting(overrides: Partial<ReportMeeting> = {}): ReportMeeting {
  return {
    id: 'meeting-1',
    meetingTypeId: 'type-1',
    meetingTypeName: 'Prayer',
    meetingTypeActive: true,
    date: '2026-01-10',
    notes: null,
    attendanceRecordedAt: '2026-01-10T10:00:00.000Z',
    recorded: true,
    presentCount: 2,
    presentSaintIds: ['saint-1', 'saint-2'],
    ...overrides,
  };
}

function saint(id: string, isActive = true): SaintRecord {
  return {
    id,
    firstName: 'First',
    lastName: id,
    gender: null,
    username: null,
    email: null,
    phone: null,
    isActive,
    tags: [],
  };
}

describe('attendancePercentage', () => {
  it('rounds to one decimal place', () => {
    expect(attendancePercentage(2, 3)).toBe('66.7%');
  });

  it('handles full and zero attendance', () => {
    expect(attendancePercentage(1, 1)).toBe('100.0%');
    expect(attendancePercentage(0, 4)).toBe('0.0%');
  });

  it('returns not applicable when the active roster is empty', () => {
    expect(attendancePercentage(0, 0)).toBe('N/A');
  });
});

describe('averageAttendancePercentage', () => {
  it('averages present counts across recorded meetings', () => {
    const meetings = [
      meeting({ presentSaintIds: ['saint-1', 'saint-2'] }),
      meeting({ presentSaintIds: ['saint-1'] }),
    ];

    expect(averageAttendancePercentage(meetings, 3)).toBe('50.0%');
  });

  it('returns not applicable for empty meetings or rosters', () => {
    expect(averageAttendancePercentage([], 3)).toBe('N/A');
    expect(averageAttendancePercentage([meeting()], 0)).toBe('N/A');
  });
});

describe('activeSaintCount', () => {  it('counts only active saints', () => {
    expect(
      activeSaintCount([saint('a'), saint('b', false), saint('c')]),
    ).toBe(2);
  });
});

describe('buildReport', () => {
  const meetings = [
    meeting({ id: 'jan', date: '2026-01-10' }),
    meeting({
      id: 'feb',
      date: '2026-02-10',
      presentSaintIds: ['saint-1'],
      presentCount: 1,
    }),
    meeting({
      id: 'mar',
      date: '2026-03-10',
      recorded: false,
      attendanceRecordedAt: null,
      presentSaintIds: [],
      presentCount: 0,
    }),
  ];
  const saints = [saint('saint-1'), saint('saint-2'), saint('saint-3')];

  it('excludes unrecorded meetings from aggregates and counts them', () => {
    const report = buildReport(meetings, saints);

    expect(report.recorded.map((entry) => entry.id)).toEqual(['jan', 'feb']);
    expect(report.unrecordedCount).toBe(1);
    expect(report.trend.map((entry) => entry.id)).toEqual(['jan', 'feb']);
    expect(report.activeCount).toBe(3);
  });

  it('orders the trend chronologically and computes percentages', () => {
    const report = buildReport(meetings, saints);

    expect(report.trend.map((entry) => entry.date)).toEqual([
      '2026-01-10',
      '2026-02-10',
    ]);
    expect(report.trend[0]?.percentage).toBe('66.7%');
    expect(report.trend[1]?.percentage).toBe('33.3%');
  });

  it('filters by type and date range', () => {
    const report = buildReport(meetings, saints, {
      meetingTypeId: 'type-1',
      from: '2026-02-01',
      to: '2026-03-01',
    });

    expect(report.filtered.map((entry) => entry.id)).toEqual(['feb']);
  });

  it('returns empty aggregates for an empty range', () => {
    const report = buildReport(meetings, saints, {
      from: '2027-01-01',
      to: '2027-12-31',
    });

    expect(report.recorded).toEqual([]);
    expect(report.trend).toEqual([]);
    expect(report.unrecordedCount).toBe(0);
  });
});

describe('perSaintHistory', () => {
  const meetings = [
    meeting({ id: 'jan', date: '2026-01-10', presentSaintIds: ['saint-1'] }),
    meeting({ id: 'feb', date: '2026-02-10', presentSaintIds: ['saint-1'] }),
    meeting({
      id: 'mar',
      date: '2026-03-10',
      presentSaintIds: ['saint-2'],
    }),
  ];

  it('returns attended meetings newest first with a total', () => {
    const history = perSaintHistory(meetings, 'saint-1');

    expect(history.meetings.map((entry) => entry.id)).toEqual(['feb', 'jan']);
    expect(history.count).toBe(2);
  });

  it('returns zero for a saint with no attendance', () => {
    const history = perSaintHistory(meetings, 'saint-3');

    expect(history.meetings).toEqual([]);
    expect(history.count).toBe(0);
  });
});
