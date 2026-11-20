import { RepositoryError } from '@/shared/data/errors';
import {
  attendanceRowId,
  collapseAttendanceRows,
  type AttendanceSnapshot,
} from '../domain/attendance';
import type { AttendanceStore } from './attendanceStore';

export interface AttendanceRepository {
  getForMeeting(meetingId: string): Promise<AttendanceSnapshot>;
  mark(meetingId: string, saintId: string): Promise<void>;
  unmark(meetingId: string, saintId: string): Promise<void>;
}

export function isAlreadyExistsError(error: unknown): boolean {
  if (!(error instanceof RepositoryError)) {
    return false;
  }

  if (
    error.code === 'DynamoDB:ConditionalCheckFailedException' ||
    error.code === 'ConditionalCheckFailedException'
  ) {
    return true;
  }

  return /conditional request failed|already exists/i.test(error.message);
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
    await assertMeeting(meetingId);
    const rows = await store.listForMeeting(meetingId);
    const presentSaintIds = collapseAttendanceRows(rows);

    return {
      meetingId,
      presentSaintIds,
      recorded: presentSaintIds.length > 0,
    };
  }

  return {
    getForMeeting,

    async mark(meetingId, saintId) {
      const id = attendanceRowId(meetingId, saintId);

      try {
        await store.create({ id, meetingId, saintId });
      } catch (error) {
        if (!isAlreadyExistsError(error)) {
          throw error;
        }
      }
    },

    async unmark(meetingId, saintId) {
      const rows = await store.listForMeeting(meetingId);
      const matching = rows.filter((row) => row.saintId === saintId);

      for (const row of matching) {
        await store.delete(row.id);
      }
    },
  };
}
