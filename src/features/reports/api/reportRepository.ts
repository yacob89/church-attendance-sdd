import { meetingRepository } from '@/features/meetings/api';
import { saintRepository } from '@/features/saints/api';
import { getDataClient } from '@/shared/data/client';
import { unwrap } from '@/shared/data/errors';
import type { ReportMeeting } from '../domain/report';
import type { SaintRecord } from '@/features/saints/domain/saint';

export type ReportData = {
  meetings: ReportMeeting[];
  saints: SaintRecord[];
};

export interface ReportRepository {
  load(): Promise<ReportData>;
}

export function createReportRepository(): ReportRepository {
  return {
    async load() {
      const client = getDataClient();
      const [meetings, saints, attendance] = await Promise.all([
        meetingRepository.list(),
        saintRepository.list(),
        client.models.Attendance.list(),
      ]);

      const presentByMeeting = new Map<string, string[]>();

      for (const row of unwrap(attendance)) {
        const current = presentByMeeting.get(row.meetingId) ?? [];
        current.push(row.saintId);
        presentByMeeting.set(row.meetingId, current);
      }

      return {
        meetings: meetings.map((meeting) => ({
          ...meeting,
          presentSaintIds: presentByMeeting.get(meeting.id) ?? [],
        })),
        saints,
      };
    },
  };
}
