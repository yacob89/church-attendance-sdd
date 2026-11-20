import { getDataClient } from '@/shared/data/client';
import { unwrap } from '@/shared/data/errors';
import type { AttendanceRow } from '../domain/attendance';

export type AttendanceMeeting = {
  id: string;
  attendanceRecordedAt: string | null;
};

export interface AttendanceStore {
  findMeeting(id: string): Promise<AttendanceMeeting | undefined>;
  markRecorded(meetingId: string, recordedAt: string): Promise<void>;
  listForMeeting(meetingId: string): Promise<AttendanceRow[]>;
  create(data: {
    meetingId: string;
    saintId: string;
    pairKey: string;
  }): Promise<{ id: string }>;
  delete(id: string): Promise<void>;
}

export function createAmplifyAttendanceStore(): AttendanceStore {
  const client = getDataClient();

  return {
    async findMeeting(id) {
      const row = unwrap(await client.models.Meeting.get({ id }));

      return row
        ? {
            id: row.id,
            attendanceRecordedAt: row.attendanceRecordedAt ?? null,
          }
        : undefined;
    },

    async markRecorded(meetingId, recordedAt) {
      unwrap(
        await client.models.Meeting.update({
          id: meetingId,
          attendanceRecordedAt: recordedAt,
        }),
      );
    },

    async listForMeeting(meetingId) {
      const rows = unwrap(
        await client.models.Attendance.list({
          filter: { meetingId: { eq: meetingId } },
        }),
      );

      return rows.map((row) => ({
        id: row.id,
        saintId: row.saintId,
        pairKey: row.pairKey,
      }));
    },

    async create(data) {
      const row = unwrap(await client.models.Attendance.create(data));
      return { id: row.id };
    },

    async delete(id) {
      unwrap(await client.models.Attendance.delete({ id }));
    },
  };
}
