import { meetingRepository } from '@/features/meetings/api';
import type { MeetingHeadcountLookup } from '@/features/meetings/api/meetingStore';
import type {
  MeetingHeadcountSummary,
  MeetingRecord,
} from '@/features/meetings/domain/meeting';
import { saintRepository } from '@/features/saints/api';
import type { SaintRecord } from '@/features/saints/domain/saint';
import { getDataClient } from '@/shared/data/client';
import { listAll } from '@/shared/data/listAll';
import { deriveMeetingCounts, type ReportMeeting } from '../domain/report';

export type ReportData = {
  meetings: ReportMeeting[];
  saints: SaintRecord[];
};

export interface ReportStore {
  listMeetings(): Promise<MeetingRecord[]>;
  listSaints(): Promise<SaintRecord[]>;
  listAllAttendance(): Promise<{ meetingId: string; saintId: string }[]>;
  listAllHeadcounts(): Promise<MeetingHeadcountLookup[]>;
}

export interface ReportRepository {
  load(): Promise<ReportData>;
}

function toSummary(
  row: MeetingHeadcountLookup | undefined,
): MeetingHeadcountSummary | null {
  if (!row) {
    return null;
  }

  return {
    brothers: row.brothers,
    sisters: row.sisters,
    total: row.brothers + row.sisters,
    confirmedByName: row.confirmedByName,
    confirmedAt: row.confirmedAt,
  };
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
    async listAllHeadcounts() {
      const rows = await listAll((nextToken) =>
        client.models.MeetingHeadcount.list({ nextToken }),
      );
      return rows.map((row) => ({
        meetingId: row.meetingId,
        brothers: row.brothers,
        sisters: row.sisters,
        confirmedByName: row.confirmedByName,
        confirmedAt: row.confirmedAt,
      }));
    },
  };
}

export function createReportRepository(
  store: ReportStore = createAmplifyReportStore(),
): ReportRepository {
  return {
    async load() {
      const [meetings, saints, attendance, headcounts] = await Promise.all([
        store.listMeetings(),
        store.listSaints(),
        store.listAllAttendance(),
        store.listAllHeadcounts(),
      ]);

      const saintsById = new Map(saints.map((saint) => [saint.id, saint]));
      const headcountsByMeeting = new Map(
        headcounts.map((row) => [row.meetingId, row]),
      );
      const presentByMeeting = new Map<string, Set<string>>();

      for (const row of attendance) {
        const current = presentByMeeting.get(row.meetingId) ?? new Set<string>();
        current.add(row.saintId);
        presentByMeeting.set(row.meetingId, current);
      }

      return {
        meetings: meetings.map((meeting) => {
          const isHeadcount = meeting.attendanceMode === 'HEADCOUNT';
          const headcount = isHeadcount
            ? (toSummary(headcountsByMeeting.get(meeting.id)) ??
              meeting.headcount)
            : null;
          const presentSaintIds = isHeadcount
            ? []
            : [...(presentByMeeting.get(meeting.id) ?? [])];
          const counts = deriveMeetingCounts(
            { attendanceMode: meeting.attendanceMode, headcount },
            presentSaintIds,
            saintsById,
          );

          return {
            ...meeting,
            headcount,
            recorded: isHeadcount
              ? headcount !== null
              : presentSaintIds.length > 0,
            presentCount: counts.total,
            presentSaintIds,
            counts,
          };
        }),
        saints,
      };
    },
  };
}
