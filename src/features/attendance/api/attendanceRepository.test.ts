import { describe, expect, it } from 'vitest';
import {
  attendanceDiff,
  attendancePairKey,
  selectableSaints,
  type AttendanceRow,
} from '../domain/attendance';
import { createAttendanceRepository } from './attendanceRepository';
import type {
  AttendanceMeeting,
  AttendanceStore,
} from './attendanceStore';

function createFakeStore(options: {
  meeting?: AttendanceMeeting | undefined;
  rows?: Omit<AttendanceRow, 'pairKey'>[];
} = {}) {
  const meeting = options.meeting ?? {
    id: 'meeting-1',
    attendanceRecordedAt: null,
  };
  const rows: AttendanceRow[] = (options.rows ?? []).map((row) => ({
    ...row,
    pairKey: attendancePairKey('meeting-1', row.saintId),
  }));
  const calls: string[] = [];
  let nextId = rows.length + 1;

  const store: AttendanceStore = {
    async findMeeting() {
      return meeting;
    },
    async markRecorded(meetingId, recordedAt) {
      meeting.attendanceRecordedAt = recordedAt;
      calls.push(`markRecorded:${meetingId}`);
    },
    async listForMeeting() {
      return rows.map((row) => ({ ...row }));
    },
    async create(data) {
      const row = {
        id: `attendance-${nextId++}`,
        saintId: data.saintId,
        pairKey: data.pairKey,
      };
      rows.push(row);
      calls.push(`create:${data.saintId}:${data.pairKey}`);
      return { id: row.id };
    },
    async delete(id) {
      const index = rows.findIndex((row) => row.id === id);
      if (index >= 0) {
        rows.splice(index, 1);
      }
      calls.push(`delete:${id}`);
    },
  };

  return { store, rows, calls, meeting };
}

describe('attendance domain', () => {
  it('computes adds and removals between sets', () => {
    expect(attendanceDiff(['a', 'b', 'c'], ['b', 'd'])).toEqual({
      toAdd: ['d'],
      toRemove: ['a', 'c'],
    });
  });

  it('builds a stable pair key', () => {
    expect(attendancePairKey('meeting-1', 'saint-1')).toBe(
      'meeting-1#saint-1',
    );
  });

  it('offers only active saints for selection', () => {
    expect(
      selectableSaints([
        { id: 'a', isActive: true },
        { id: 'b', isActive: false },
        { id: 'c', isActive: true },
      ]).map((saint) => saint.id),
    ).toEqual(['a', 'c']);
  });
});

describe('createAttendanceRepository', () => {
  it('returns the present set and recorded marker', async () => {
    const { store } = createFakeStore({
      meeting: {
        id: 'meeting-1',
        attendanceRecordedAt: '2026-01-10T10:00:00.000Z',
      },
      rows: [
        { id: 'attendance-1', saintId: 'saint-1' },
        { id: 'attendance-2', saintId: 'saint-2' },
      ],
    });
    const repository = createAttendanceRepository(store);

    const snapshot = await repository.getForMeeting('meeting-1');

    expect(snapshot.presentSaintIds).toEqual(['saint-1', 'saint-2']);
    expect(snapshot.recordedAt).toBe('2026-01-10T10:00:00.000Z');
  });

  it('adds and removes only the changed saints', async () => {
    const { store, rows, calls } = createFakeStore({
      rows: [
        { id: 'attendance-1', saintId: 'saint-1' },
        { id: 'attendance-2', saintId: 'saint-2' },
        { id: 'attendance-3', saintId: 'saint-3' },
      ],
    });
    const repository = createAttendanceRepository(store);

    const snapshot = await repository.save('meeting-1', ['saint-2', 'saint-4']);

    expect(snapshot.presentSaintIds.sort()).toEqual(['saint-2', 'saint-4']);
    expect(calls).toContain('delete:attendance-1');
    expect(calls).toContain('delete:attendance-3');
    expect(calls).toContain('create:saint-4:meeting-1#saint-4');
    expect(rows.map((row) => row.saintId).sort()).toEqual([
      'saint-2',
      'saint-4',
    ]);
  });

  it('is idempotent when the same set is saved twice', async () => {
    const { store, rows, calls } = createFakeStore();
    const repository = createAttendanceRepository(store);

    await repository.save('meeting-1', ['saint-1']);
    await repository.save('meeting-1', ['saint-1']);

    expect(rows).toHaveLength(1);
    expect(calls.filter((call) => call.startsWith('create:'))).toHaveLength(1);
    expect(calls.filter((call) => call.startsWith('delete:'))).toHaveLength(0);
  });

  it('records an empty meeting', async () => {
    const { store, rows, calls } = createFakeStore({
      rows: [{ id: 'attendance-1', saintId: 'saint-1' }],
    });
    const repository = createAttendanceRepository(store);

    const snapshot = await repository.save('meeting-1', []);

    expect(snapshot.presentSaintIds).toEqual([]);
    expect(snapshot.recordedAt).toBeTruthy();
    expect(rows).toHaveLength(0);
    expect(calls.filter((call) => call.startsWith('markRecorded:'))).toHaveLength(
      1,
    );
  });

  it('rejects a meeting that no longer exists', async () => {
    const { store } = createFakeStore();
    store.findMeeting = async () => undefined;
    const repository = createAttendanceRepository(store);

    await expect(repository.getForMeeting('missing')).rejects.toThrowError(
      'The meeting no longer exists.',
    );
  });
});
