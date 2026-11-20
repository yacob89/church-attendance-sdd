import { meetingRepository } from '@/features/meetings/api';
import type { MeetingRecord } from '@/features/meetings/domain/meeting';
import { saintRepository } from '@/features/saints/api';
import type { SaintRecord } from '@/features/saints/domain/saint';
import { getDataClient } from '@/shared/data/client';
import { listAll } from '@/shared/data/listAll';
import type { ReportMeeting } from '../domain/report';

export type ReportData = {
  meetings: ReportMeeting[];
  saints: SaintRecord[];
};

export interface ReportStore {
  listMeetings(): Promise<MeetingRecord[]>;
  listSaints(): Promise<SaintRecord[]>;
  listAllAttendance(): Promise<{ meetingId: string; saintId: string }[]>;
}

export interface ReportRepository {
  load(): Promise<ReportData>;
}

export function createAmplifyReportStore(
  client: ReturnType<typeof getDataClient> = getDataClient(),
): ReportStore {
  return {
    listMeetings: () => meetingRepository.list(),
    listSaints: () => saintRepository.list(),
    async listAllAttendance() {
      const rows = await listAll((nextToken) =>
        client.models.Attendance.list({ nextToken }),
      );
      return rows.map((row) => ({
        meetingId: row.meetingId,
        saintId: row.saintId,
      }));
    },
  };
}

export function createReportRepository(
  store: ReportStore = createAmplifyReportStore(),
): ReportRepository {
  return {
    async load() {
      const [meetings, saints, attendance] = await Promise.all([
        store.listMeetings(),
        store.listSaints(),
        store.listAllAttendance(),
      ]);

      const presentByMeeting = new Map<string, Set<string>>();

      for (const row of attendance) {
        const current = presentByMeeting.get(row.meetingId) ?? new Set<string>();
        current.add(row.saintId);
        presentByMeeting.set(row.meetingId, current);
      }

      return {
        meetings: meetings.map((meeting) => ({
          ...meeting,
          presentSaintIds: [...(presentByMeeting.get(meeting.id) ?? [])],
        })),
        saints,
      };
    },
  };
}
