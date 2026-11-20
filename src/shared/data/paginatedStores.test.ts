import { describe, expect, it, vi } from 'vitest';
import { createAmplifyAttendanceStore } from '@/features/attendance/api/attendanceStore';
import { createAmplifyMeetingStore } from '@/features/meetings/api/meetingStore';
import {
  createAmplifyReportStore,
  createReportRepository,
} from '@/features/reports/api/reportRepository';
import { createAmplifySaintStore } from '@/features/saints/api/saintStore';
import type { getDataClient } from './client';

type DataClient = ReturnType<typeof getDataClient>;

function paginate<T>(items: T[], pageSize = 50) {
  return vi.fn(async (options?: { nextToken?: string | null }) => {
    const start = options?.nextToken ? Number(options.nextToken) : 0;
    const slice = items.slice(start, start + pageSize);
    const nextStart = start + pageSize;
    return {
      data: slice,
      nextToken: nextStart < items.length ? String(nextStart) : null,
    };
  });
}

describe('paginated Amplify stores (>100 rows)', () => {
  it('loads all >100 saints, tags, and links via listAll in saintStore', async () => {
    const saints = Array.from({ length: 135 }, (_, index) => ({
      id: `saint-${index + 1}`,
      firstName: `First${index + 1}`,
      lastName: `Last${index + 1}`,
      gender: index % 2 === 0 ? ('MALE' as const) : ('FEMALE' as const),
      isActive: true,
    }));
    const listSaints = paginate(saints, 50);

    const fakeClient = {
      models: {
        Saint: { list: listSaints },
      },
    } as unknown as DataClient;

    const store = createAmplifySaintStore(fakeClient);
    const result = await store.listSaints();

    expect(result).toHaveLength(135);
    expect(result[0]?.id).toBe('saint-1');
    expect(result[134]?.id).toBe('saint-135');
    expect(listSaints).toHaveBeenCalledTimes(3);
  });

  it('reads >100 meeting attendance rows via the meetingId index query instead of a scan', async () => {
    const rows = Array.from({ length: 125 }, (_, index) => ({
      id: `meeting-1#saint-${index + 1}`,
      meetingId: 'meeting-1',
      saintId: `saint-${index + 1}`,
    }));

    const listScan = vi.fn();
    const byMeeting = vi.fn(
      async (
        key: { meetingId: string },
        options?: { nextToken?: string | null },
      ) => {
        expect(key).toEqual({ meetingId: 'meeting-1' });
        const start = options?.nextToken ? Number(options.nextToken) : 0;
        const slice = rows.slice(start, start + 50);
        const nextStart = start + 50;
        return {
          data: slice,
          nextToken: nextStart < rows.length ? String(nextStart) : null,
        };
      },
    );

    const fakeClient = {
      models: {
        Attendance: {
          list: listScan,
          listAttendanceByMeetingId: byMeeting,
        },
      },
    } as unknown as DataClient;

    const attendanceStore = createAmplifyAttendanceStore(fakeClient);
    const attendanceRows = await attendanceStore.listForMeeting('meeting-1');
    expect(attendanceRows).toHaveLength(125);
    expect(byMeeting).toHaveBeenCalledTimes(3);
    expect(listScan).not.toHaveBeenCalled();

    const meetingStore = createAmplifyMeetingStore(fakeClient);
    const meetingAttendance = await meetingStore.listAttendance('meeting-1');
    expect(meetingAttendance).toHaveLength(125);
    expect(listScan).not.toHaveBeenCalled();
  });

  it('loads all >100 attendance rows via listAll in meetingStore and reportRepository', async () => {
    const rows = Array.from({ length: 140 }, (_, index) => ({
      id: `meeting-1#saint-${index + 1}`,
      meetingId: 'meeting-1',
      saintId: `saint-${index + 1}`,
    }));
    const listAttendance = paginate(rows, 50);

    const headcounts = Array.from({ length: 115 }, (_, index) => ({
      meetingId: `hc-${index + 1}`,
      brothers: 10,
      sisters: 12,
      confirmedByName: 'operator@example.com',
      confirmedAt: '2026-01-10T10:00:00.000Z',
    }));
    const listHeadcounts = paginate(headcounts, 50);

    const fakeClient = {
      models: {
        Attendance: { list: listAttendance },
        MeetingHeadcount: { list: listHeadcounts },
      },
    } as unknown as DataClient;

    const meetingStore = createAmplifyMeetingStore(fakeClient);
    const allForMeetings = await meetingStore.listAllAttendance();
    expect(allForMeetings).toHaveLength(140);
    expect(listAttendance).toHaveBeenCalledTimes(3);

    const allHeadcountsForMeetings = await meetingStore.listAllHeadcounts();
    expect(allHeadcountsForMeetings).toHaveLength(115);
    expect(listHeadcounts).toHaveBeenCalledTimes(3);

    const reportStore = createAmplifyReportStore(fakeClient);
    const reportAttendance = await reportStore.listAllAttendance();
    expect(reportAttendance).toHaveLength(140);

    const reportHeadcounts = await reportStore.listAllHeadcounts();
    expect(reportHeadcounts).toHaveLength(115);

    const reportRepo = createReportRepository({
      listMeetings: async () => [
        {
          id: 'meeting-1',
          meetingTypeId: 'type-1',
          meetingTypeName: 'Prayer',
          meetingTypeActive: true,
          date: '2026-01-10',
          notes: null,
          attendanceMode: 'NAMED',
          recorded: true,
          presentCount: 140,
          headcount: null,
        },
        {
          id: 'hc-1',
          meetingTypeId: 'type-1',
          meetingTypeName: 'Conference',
          meetingTypeActive: true,
          date: '2026-01-12',
          notes: null,
          attendanceMode: 'HEADCOUNT',
          recorded: false,
          presentCount: 0,
          headcount: null,
        },
      ],
      listSaints: async () =>
        Array.from({ length: 140 }, (_, index) => ({
          id: `saint-${index + 1}`,
          firstName: `First${index + 1}`,
          lastName: `Last${index + 1}`,
          gender: 'MALE',
          username: null,
          email: null,
          phone: null,
          isActive: true,
          tags: [],
        })),
      listAllAttendance: () => reportStore.listAllAttendance(),
      listAllHeadcounts: () => reportStore.listAllHeadcounts(),
    });

    const data = await reportRepo.load();
    expect(data.saints).toHaveLength(140);
    expect(data.meetings[0]?.presentSaintIds).toHaveLength(140);
    expect(data.meetings[0]?.counts).toEqual({
      brothers: 140,
      sisters: 0,
      notSpecified: 0,
      total: 140,
    });
    expect(data.meetings[1]).toMatchObject({
      recorded: true,
      presentSaintIds: [],
      counts: { brothers: 10, sisters: 12, notSpecified: 0, total: 22 },
    });
  });
});
