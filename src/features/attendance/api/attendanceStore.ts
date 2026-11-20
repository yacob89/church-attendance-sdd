import { getDataClient } from '@/shared/data/client';
import { unwrap } from '@/shared/data/errors';
import { listAll } from '@/shared/data/listAll';
import type { AttendanceRow } from '../domain/attendance';

export type AttendanceMeeting = {
  id: string;
};

export interface AttendanceStore {
  findMeeting(id: string): Promise<AttendanceMeeting | undefined>;
  listForMeeting(meetingId: string): Promise<AttendanceRow[]>;
  create(data: {
    id: string;
    meetingId: string;
    saintId: string;
  }): Promise<{ id: string }>;
  delete(id: string): Promise<void>;
}

export function createAmplifyAttendanceStore(
  client: ReturnType<typeof getDataClient> = getDataClient(),
): AttendanceStore {
  return {
    async findMeeting(id) {
      const result = await client.models.Meeting.get({ id });
      if (result.errors?.length) {
        unwrap(result);
      }

      return result.data ? { id: result.data.id } : undefined;
    },

    async listForMeeting(meetingId) {
      const rows = await listAll((nextToken) =>
        client.models.Attendance.listAttendanceByMeetingId(
          { meetingId },
          { nextToken },
        ),
      );

      return rows.map((row) => ({
        id: row.id,
        saintId: row.saintId,
      }));
    },

    async create(data) {
      const row = unwrap(await client.models.Attendance.create(data));
      return { id: row.id };
    },

    async delete(id) {
      const result = await client.models.Attendance.delete({ id });
      if (result.errors?.length) {
        unwrap(result);
      }
    },
  };
}
