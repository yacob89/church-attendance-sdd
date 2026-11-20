import { describe, expect, it } from 'vitest';
import type { SaintGender, SaintRecord } from '@/features/saints/domain/saint';
import {
  activeSaintCount,
  attendancePercentage,
  averageAttendancePercentage,
  buildReport,
  deriveMeetingCounts,
  meetingAttendancePercentage,
  perSaintHistory,
  type ReportMeeting,
} from './report';

function meeting(overrides: Partial<ReportMeeting> = {}): ReportMeeting {
  const presentSaintIds = overrides.presentSaintIds ?? ['saint-1', 'saint-2'];
  return {
    id: 'meeting-1',
    meetingTypeId: 'type-1',
    meetingTypeName: 'Prayer',
    meetingTypeActive: true,
    date: '2026-01-10',
    notes: null,
    attendanceMode: 'NAMED',
    recorded: true,
    presentCount: presentSaintIds.length,
    headcount: null,
    presentSaintIds,
    counts: {
      brothers: 0,
      sisters: 0,
      notSpecified: presentSaintIds.length,
      total: presentSaintIds.length,
    },
    ...overrides,
  };
}

function saint(
  id: string,
  isActive = true,
  gender: SaintGender | null = null,
): SaintRecord {
  return {
    id,
    firstName: 'First',
    lastName: id,
    gender,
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

  it('excludes headcount and unrecorded meetings from percentage aggregates', () => {
    const meetings = [
      meeting({
        id: 'named-1',
        presentSaintIds: ['saint-1', 'saint-2'],
        counts: { brothers: 1, sisters: 1, notSpecified: 0, total: 2 },
      }),
      meeting({
        id: 'named-2',
        presentSaintIds: ['saint-1'],
        counts: { brothers: 1, sisters: 0, notSpecified: 0, total: 1 },
      }),
      meeting({
        id: 'hc-1',
        attendanceMode: 'HEADCOUNT',
        recorded: true,
        presentSaintIds: [],
        headcount: {
          brothers: 60,
          sisters: 80,
          total: 140,
          confirmedByName: 'op@example.com',
          confirmedAt: '2026-01-15T10:00:00.000Z',
        },
        counts: { brothers: 60, sisters: 80, notSpecified: 0, total: 140 },
      }),
      meeting({
        id: 'unrecorded',
        recorded: false,
        presentSaintIds: [],
        counts: { brothers: 0, sisters: 0, notSpecified: 0, total: 0 },
      }),
    ];

    expect(averageAttendancePercentage(meetings, 3)).toBe('50.0%');
    expect(
      averageAttendancePercentage(
        meetings.filter((entry) => entry.id === 'hc-1'),
        3,
      ),
    ).toBe('N/A');
  });
});

describe('deriveMeetingCounts & meetingAttendancePercentage', () => {
  const saints = [
    saint('b1', true, 'MALE'),
    saint('s1', true, 'FEMALE'),
    saint('u1', true, null),
  ];
  const saintsById = new Map(saints.map((entry) => [entry.id, entry]));

  it('derives brothers, sisters, notSpecified, and total for named meetings', () => {
    const counts = deriveMeetingCounts(
      { attendanceMode: 'NAMED', headcount: null },
      ['b1', 's1', 'u1'],
      saintsById,
    );

    expect(counts).toEqual({
      brothers: 1,
      sisters: 1,
      notSpecified: 1,
      total: 3,
    });
    expect(
      meetingAttendancePercentage(
        { attendanceMode: 'NAMED', counts },
        3,
      ),
    ).toBe('100.0%');
  });

  it('derives counts from confirmed headcount and marks percentage N/A', () => {
    const counts = deriveMeetingCounts(
      {
        attendanceMode: 'HEADCOUNT',
        headcount: {
          brothers: 35,
          sisters: 42,
          total: 77,
          confirmedByName: 'op@example.com',
          confirmedAt: '2026-01-10T10:00:00.000Z',
        },
      },
      [],
      saintsById,
    );

    expect(counts).toEqual({
      brothers: 35,
      sisters: 42,
      notSpecified: 0,
      total: 77,
    });
    expect(
      meetingAttendancePercentage(
        { attendanceMode: 'HEADCOUNT', counts },
        3,
      ),
    ).toBe('N/A');
  });

  it('returns zero counts for an unrecorded headcount meeting', () => {
    const counts = deriveMeetingCounts(
      { attendanceMode: 'HEADCOUNT', headcount: null },
      [],
      saintsById,
    );

    expect(counts).toEqual({
      brothers: 0,
      sisters: 0,
      notSpecified: 0,
      total: 0,
    });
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

  it('includes brothers, sisters, total, and mode in the trend for mixed named, headcount, and unrecorded meetings', () => {
    const genderedSaints = [
      saint('saint-1', true, 'MALE'),
      saint('saint-2', true, 'FEMALE'),
      saint('saint-3', true, null),
    ];
    const mixed = [
      meeting({
        id: 'named-jan',
        date: '2026-01-10',
        presentSaintIds: ['saint-1', 'saint-2', 'saint-3'],
      }),
      meeting({
        id: 'hc-jan',
        date: '2026-01-20',
        attendanceMode: 'HEADCOUNT',
        recorded: true,
        presentSaintIds: [],
        headcount: {
          brothers: 40,
          sisters: 55,
          total: 95,
          confirmedByName: 'operator@example.com',
          confirmedAt: '2026-01-20T11:00:00.000Z',
        },
      }),
      meeting({
        id: 'hc-unrecorded',
        date: '2026-01-25',
        attendanceMode: 'HEADCOUNT',
        recorded: false,
        presentSaintIds: [],
        headcount: null,
      }),
    ];

    const report = buildReport(mixed, genderedSaints);

    expect(report.unrecordedCount).toBe(1);
    expect(report.headcountRecordedCount).toBe(1);
    expect(report.trend).toEqual([
      {
        id: 'named-jan',
        date: '2026-01-10',
        meetingTypeName: 'Prayer',
        mode: 'NAMED',
        brothers: 1,
        sisters: 1,
        notSpecified: 1,
        total: 3,
        presentCount: 3,
        percentage: '100.0%',
      },
      {
        id: 'hc-jan',
        date: '2026-01-20',
        meetingTypeName: 'Prayer',
        mode: 'HEADCOUNT',
        brothers: 40,
        sisters: 55,
        notSpecified: 0,
        total: 95,
        presentCount: 95,
        percentage: 'N/A',
      },
    ]);
    expect(
      averageAttendancePercentage(report.recorded, report.activeCount),
    ).toBe('100.0%');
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
