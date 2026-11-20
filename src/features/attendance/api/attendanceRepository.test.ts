import { describe, expect, it } from 'vitest';
import { RepositoryError } from '@/shared/data/errors';
import {
  attendanceRowId,
  collapseAttendanceRows,
  selectableSaints,
  type AttendanceRow,
} from '../domain/attendance';
import { createAttendanceRepository } from './attendanceRepository';
import type {
  AttendanceMeeting,
  AttendanceStore,
} from './attendanceStore';

function createFakeStore(
  options: {
    meeting?: AttendanceMeeting | undefined;
    rows?: AttendanceRow[];
  } = {},
) {
  const meeting = options.meeting ?? { id: 'meeting-1' };
  const rows: AttendanceRow[] = (options.rows ?? []).map((row) => ({ ...row }));
  const calls: string[] = [];

  const store: AttendanceStore = {
    async findMeeting() {
      return meeting;
    },
    async listForMeeting() {
      return rows.map((row) => ({ ...row }));
    },
    async create(data) {
      if (rows.some((row) => row.id === data.id)) {
        throw new RepositoryError('The conditional request failed', {
          code: 'DynamoDB:ConditionalCheckFailedException',
        });
      }
      const row = {
        id: data.id,
        saintId: data.saintId,
      };
      rows.push(row);
      calls.push(`create:${data.id}`);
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
  it('builds a deterministic row id', () => {
    expect(attendanceRowId('meeting-1', 'saint-1')).toBe('meeting-1#saint-1');
  });

  it('collapses duplicate rows by saintId', () => {
    expect(
      collapseAttendanceRows([
        { id: 'legacy-1', saintId: 'saint-1' },
        { id: 'meeting-1#saint-1', saintId: 'saint-1' },
        { id: 'meeting-1#saint-2', saintId: 'saint-2' },
      ]),
    ).toEqual(['saint-1', 'saint-2']);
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
  it('returns collapsed present saints and derives recorded from row presence', async () => {
    const { store } = createFakeStore({
      rows: [
        { id: 'legacy-1', saintId: 'saint-1' },
        { id: 'meeting-1#saint-1', saintId: 'saint-1' },
        { id: 'meeting-1#saint-2', saintId: 'saint-2' },
      ],
    });
    const repository = createAttendanceRepository(store);

    const snapshot = await repository.getForMeeting('meeting-1');

    expect(snapshot.presentSaintIds).toEqual(['saint-1', 'saint-2']);
    expect(snapshot.recorded).toBe(true);
  });

  it('marks a meeting as not recorded when no attendance rows exist', async () => {
    const { store } = createFakeStore({ rows: [] });
    const repository = createAttendanceRepository(store);

    const snapshot = await repository.getForMeeting('meeting-1');

    expect(snapshot.presentSaintIds).toEqual([]);
    expect(snapshot.recorded).toBe(false);
  });

  it('marks a saint with deterministic id and treats repeat marks as success', async () => {
    const { store, rows } = createFakeStore();
    const repository = createAttendanceRepository(store);

    await repository.mark('meeting-1', 'saint-1');
    await repository.mark('meeting-1', 'saint-1');

    expect(rows).toEqual([{ id: 'meeting-1#saint-1', saintId: 'saint-1' }]);
  });

  it('handles concurrent marks without duplicating or throwing', async () => {
    const { store, rows } = createFakeStore();
    const repository = createAttendanceRepository(store);

    await Promise.all([
      repository.mark('meeting-1', 'saint-1'),
      repository.mark('meeting-1', 'saint-1'),
      repository.mark('meeting-1', 'saint-1'),
    ]);

    expect(rows).toEqual([{ id: 'meeting-1#saint-1', saintId: 'saint-1' }]);
  });

  it('rethrows non-duplicate errors on mark', async () => {
    const { store } = createFakeStore();
    store.create = async () => {
      throw new RepositoryError('Not Authorized', { code: 'Unauthorized' });
    };
    const repository = createAttendanceRepository(store);

    await expect(repository.mark('meeting-1', 'saint-1')).rejects.toThrowError(
      'Not Authorized',
    );
  });

  it('unmarks by deleting every row found for the pair including duplicates', async () => {
    const { store, rows, calls } = createFakeStore({
      rows: [
        { id: 'legacy-uuid-1', saintId: 'saint-1' },
        { id: 'meeting-1#saint-1', saintId: 'saint-1' },
        { id: 'meeting-1#saint-2', saintId: 'saint-2' },
      ],
    });
    const repository = createAttendanceRepository(store);

    await repository.unmark('meeting-1', 'saint-1');

    expect(calls).toEqual(['delete:legacy-uuid-1', 'delete:meeting-1#saint-1']);
    expect(rows).toEqual([{ id: 'meeting-1#saint-2', saintId: 'saint-2' }]);
  });

  it('unmarking an absent saint succeeds without deleting anything', async () => {
    const { store, rows, calls } = createFakeStore({
      rows: [{ id: 'meeting-1#saint-1', saintId: 'saint-1' }],
    });
    const repository = createAttendanceRepository(store);

    await repository.unmark('meeting-1', 'saint-999');

    expect(calls).toEqual([]);
    expect(rows).toHaveLength(1);
  });

  it('returns to not recorded after unmarking the last saint', async () => {
    const { store } = createFakeStore({
      rows: [{ id: 'meeting-1#saint-1', saintId: 'saint-1' }],
    });
    const repository = createAttendanceRepository(store);

    expect((await repository.getForMeeting('meeting-1')).recorded).toBe(true);

    await repository.unmark('meeting-1', 'saint-1');

    const after = await repository.getForMeeting('meeting-1');
    expect(after.presentSaintIds).toEqual([]);
    expect(after.recorded).toBe(false);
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
