import { RepositoryError } from '@/shared/data/errors';
import {
  attendanceDiff,
  attendancePairKey,
  type AttendanceSnapshot,
} from '../domain/attendance';
import type { AttendanceStore } from './attendanceStore';

export interface AttendanceRepository {
  getForMeeting(meetingId: string): Promise<AttendanceSnapshot>;
  save(
    meetingId: string,
    presentSaintIds: string[],
  ): Promise<AttendanceSnapshot>;
}

export function createAttendanceRepository(
  store: AttendanceStore,
): AttendanceRepository {
  async function assertMeeting(meetingId: string) {
    const meeting = await store.findMeeting(meetingId);

    if (!meeting) {
      throw new RepositoryError('The meeting no longer exists.');
    }

    return meeting;
  }

  async function getForMeeting(meetingId: string): Promise<AttendanceSnapshot> {
    const meeting = await assertMeeting(meetingId);
    const rows = await store.listForMeeting(meetingId);

    return {
      meetingId,
      presentSaintIds: rows.map((row) => row.saintId),
      recordedAt: meeting.attendanceRecordedAt,
    };
  }

  return {
    getForMeeting,

    async save(meetingId, presentSaintIds) {
      await assertMeeting(meetingId);

      const desired = [...new Set(presentSaintIds)];
      const rows = await store.listForMeeting(meetingId);
      const current = rows.map((row) => row.saintId);
      const { toAdd, toRemove } = attendanceDiff(current, desired);

      for (const saintId of toRemove) {
        const row = rows.find((entry) => entry.saintId === saintId);
        if (row) {
          await store.delete(row.id);
        }
      }

      for (const saintId of toAdd) {
        await store.create({
          meetingId,
          saintId,
          pairKey: attendancePairKey(meetingId, saintId),
        });
      }

      await store.markRecorded(meetingId, new Date().toISOString());

      return getForMeeting(meetingId);
    },
  };
}
