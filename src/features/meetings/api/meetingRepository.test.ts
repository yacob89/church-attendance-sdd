import { describe, expect, it } from 'vitest';
import { filterMeetings, type MeetingRecord } from '../domain/meeting';
import { createMeetingRepository } from './meetingRepository';
import type {
  MeetingBase,
  MeetingStore,
  MeetingTypeLookup,
} from './meetingStore';

const activeType: MeetingTypeLookup = {
  id: 'type-1',
  name: 'Prayer',
  isActive: true,
};

const retiredType: MeetingTypeLookup = {
  id: 'type-2',
  name: 'Youth',
  isActive: false,
};

function meeting(overrides: Partial<MeetingBase> = {}): MeetingBase {
  return {
    id: 'meeting-1',
    meetingTypeId: activeType.id,
    date: '2026-01-10',
    notes: null,
    ...overrides,
  };
}

function createFakeStore(
  options: {
    meetings?: MeetingBase[];
    types?: MeetingTypeLookup[];
    attendance?: Record<string, { id: string; saintId: string }[]>;
  } = {},
) {
  const meetings = (options.meetings ?? []).map((entry) => ({ ...entry }));
  const types = options.types ?? [activeType, retiredType];
  const attendance = new Map(
    Object.entries(options.attendance ?? {}).map(([meetingId, rows]) => [
      meetingId,
      rows.map((row) => ({ ...row })),
    ]),
  );
  const calls: string[] = [];
  let nextId = meetings.length + 1;

  const store: MeetingStore = {
    async list() {
      return meetings.map((entry) => ({ ...entry }));
    },
    async find(id) {
      const entry = meetings.find((item) => item.id === id);
      return entry ? { ...entry } : undefined;
    },
    async create(data) {
      const entry = {
        id: `meeting-${nextId++}`,
        ...data,
      };
      meetings.push(entry);
      calls.push(`create:${entry.id}`);
      return { ...entry };
    },
    async update(id, data) {
      const index = meetings.findIndex((item) => item.id === id);
      const entry = {
        id,
        ...data,
      };
      if (index >= 0) {
        meetings[index] = entry;
      }
      calls.push(`update:${id}`);
      return { ...entry };
    },
    async delete(id) {
      const index = meetings.findIndex((item) => item.id === id);
      if (index >= 0) {
        meetings.splice(index, 1);
      }
      calls.push(`deleteMeeting:${id}`);
    },
    async listMeetingTypes() {
      return [...types];
    },
    async findMeetingType(id) {
      return types.find((type) => type.id === id);
    },
    async listAttendance(meetingId) {
      return attendance.get(meetingId) ?? [];
    },
    async deleteAttendance(id) {
      calls.push(`deleteAttendance:${id}`);
      for (const rows of attendance.values()) {
        const index = rows.findIndex((row) => row.id === id);
        if (index >= 0) {
          rows.splice(index, 1);
        }
      }
    },
    async listAllAttendance() {
      const rows: { meetingId: string; saintId: string }[] = [];
      for (const [meetingId, entries] of attendance) {
        for (const entry of entries) {
          rows.push({ meetingId, saintId: entry.saintId });
        }
      }
      return rows;
    },
  };

  return { store, meetings, attendance, calls };
}

function record(overrides: Partial<MeetingRecord> = {}): MeetingRecord {
  return {
    id: 'meeting-1',
    meetingTypeId: activeType.id,
    meetingTypeName: activeType.name,
    meetingTypeActive: true,
    date: '2026-01-10',
    notes: null,
    recorded: false,
    presentCount: 0,
    ...overrides,
  };
}

describe('filterMeetings', () => {
  const meetings = [
    record({ id: 'm1', meetingTypeId: 'type-1', date: '2026-01-01' }),
    record({ id: 'm2', meetingTypeId: 'type-2', date: '2026-02-01' }),
    record({ id: 'm3', meetingTypeId: 'type-1', date: '2026-03-01' }),
  ];

  it('filters by meeting type', () => {
    expect(
      filterMeetings(meetings, { meetingTypeId: 'type-1' }).map((m) => m.id),
    ).toEqual(['m1', 'm3']);
  });

  it('filters by a date range inclusively', () => {
    expect(
      filterMeetings(meetings, { from: '2026-02-01', to: '2026-03-01' }).map(
        (m) => m.id,
      ),
    ).toEqual(['m2', 'm3']);
  });

  it('returns everything when no filters are set', () => {
    expect(filterMeetings(meetings)).toHaveLength(3);
  });
});

describe('createMeetingRepository', () => {
  it('rejects a missing type and an invalid date', async () => {
    const { store } = createFakeStore();
    const repository = createMeetingRepository(store);

    await expect(
      repository.create({ meetingTypeId: '', date: '2026-01-10' }),
    ).rejects.toThrowError('Meeting type is required.');
    await expect(
      repository.create({ meetingTypeId: activeType.id, date: '2026-99-99' }),
    ).rejects.toThrowError('A valid meeting date is required.');
  });

  it('rejects a retired type on create', async () => {
    const { store } = createFakeStore();
    const repository = createMeetingRepository(store);

    await expect(
      repository.create({
        meetingTypeId: retiredType.id,
        date: '2026-01-10',
      }),
    ).rejects.toThrowError(
      'The selected meeting type is retired. Choose an active type.',
    );
  });

  it('rejects a retired type on update', async () => {
    const { store } = createFakeStore({ meetings: [meeting()] });
    const repository = createMeetingRepository(store);

    await expect(
      repository.update('meeting-1', {
        meetingTypeId: retiredType.id,
        date: '2026-01-11',
      }),
    ).rejects.toThrowError(
      'The selected meeting type is retired. Choose an active type.',
    );
  });

  it('derives recorded and presentCount from attendance rows (collapsing duplicates) newest first', async () => {
    const { store } = createFakeStore({
      meetings: [
        meeting({ id: 'm1', date: '2026-01-01' }),
        meeting({ id: 'm2', date: '2026-02-01' }),
      ],
      attendance: {
        m2: [
          { id: 'attendance-1', saintId: 'saint-1' },
          { id: 'attendance-dup', saintId: 'saint-1' },
        ],
      },
    });
    const repository = createMeetingRepository(store);

    const listed = await repository.list();

    expect(listed.map((entry) => entry.id)).toEqual(['m2', 'm1']);
    expect(listed[0]).toMatchObject({
      meetingTypeName: 'Prayer',
      recorded: true,
      presentCount: 1,
    });
    expect(listed[1]?.recorded).toBe(false);
    expect(listed[1]?.presentCount).toBe(0);
  });

  it('returns to not recorded when the last attendance row is removed', async () => {
    const { store, attendance } = createFakeStore({
      meetings: [meeting({ id: 'm1' })],
      attendance: {
        m1: [{ id: 'm1#saint-1', saintId: 'saint-1' }],
      },
    });
    const repository = createMeetingRepository(store);

    expect(await repository.get('m1')).toMatchObject({
      recorded: true,
      presentCount: 1,
    });

    attendance.set('m1', []);

    expect(await repository.get('m1')).toMatchObject({
      recorded: false,
      presentCount: 0,
    });
  });

  it('deletes attendance rows before the meeting', async () => {
    const { store, meetings, calls } = createFakeStore({
      meetings: [meeting()],
      attendance: {
        'meeting-1': [
          { id: 'attendance-1', saintId: 'saint-1' },
          { id: 'attendance-2', saintId: 'saint-2' },
        ],
      },
    });
    const repository = createMeetingRepository(store);

    await repository.remove('meeting-1');

    expect(calls).toEqual([
      'deleteAttendance:attendance-1',
      'deleteAttendance:attendance-2',
      'deleteMeeting:meeting-1',
    ]);
    expect(meetings).toHaveLength(0);
  });

  it('normalizes empty notes to null', async () => {
    const { store, meetings } = createFakeStore();
    const repository = createMeetingRepository(store);

    await repository.create({
      meetingTypeId: activeType.id,
      date: '2026-01-10',
      notes: '   ',
    });

    expect(meetings[0]?.notes).toBeNull();
  });
});
