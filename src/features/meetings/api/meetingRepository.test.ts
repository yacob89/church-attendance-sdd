import { describe, expect, it, vi } from 'vitest';
import type { getDataClient } from '@/shared/data/client';
import {
  filterMeetings,
  meetingInputSchema,
  normalizeAttendanceMode,
  sortMeetings,
  type MeetingRecord,
} from '../domain/meeting';
import {
  createMeetingRepository,
  MODE_CHANGE_BLOCKED_MESSAGE,
} from './meetingRepository';
import {
  createAmplifyMeetingStore,
  type MeetingBase,
  type MeetingHeadcountLookup,
  type MeetingStore,
  type MeetingTypeLookup,
} from './meetingStore';

type DataClient = ReturnType<typeof getDataClient>;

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
    attendanceMode: 'NAMED',
    ...overrides,
  };
}

function createFakeStore(
  options: {
    meetings?: MeetingBase[];
    types?: MeetingTypeLookup[];
    attendance?: Record<string, { id: string; saintId: string }[]>;
    headcounts?: Record<string, MeetingHeadcountLookup>;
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
  const headcounts = new Map(
    Object.entries(options.headcounts ?? {}).map(([meetingId, row]) => [
      meetingId,
      { ...row },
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
    async findHeadcount(meetingId) {
      const row = headcounts.get(meetingId);
      return row ? { ...row } : undefined;
    },
    async listAllHeadcounts() {
      return [...headcounts.values()].map((row) => ({ ...row }));
    },
    async deleteHeadcount(meetingId) {
      calls.push(`deleteHeadcount:${meetingId}`);
      headcounts.delete(meetingId);
    },
  };

  return { store, meetings, attendance, headcounts, calls };
}

function record(overrides: Partial<MeetingRecord> = {}): MeetingRecord {
  return {
    id: 'meeting-1',
    meetingTypeId: activeType.id,
    meetingTypeName: activeType.name,
    meetingTypeActive: true,
    date: '2026-01-10',
    notes: null,
    attendanceMode: 'NAMED',
    recorded: false,
    presentCount: 0,
    headcount: null,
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

describe('sortMeetings', () => {
  const mJan = record({
    id: 'm-jan',
    meetingTypeName: 'Prayer',
    date: '2026-01-10',
  });
  const mFeb = record({
    id: 'm-feb',
    meetingTypeName: 'Prayer',
    date: '2026-02-15',
  });
  const mMarA = record({
    id: 'm-mar-a',
    meetingTypeName: 'gospel',
    date: '2026-03-20',
  });
  const mMarB = record({
    id: 'm-mar-b',
    meetingTypeName: 'Prayer',
    date: '2026-03-20',
  });
  const mMarSameType1 = record({
    id: 'm-mar-2',
    meetingTypeName: 'Prayer',
    date: '2026-03-20',
  });
  const mMarSameType2 = record({
    id: 'm-mar-1',
    meetingTypeName: 'Prayer',
    date: '2026-03-20',
  });

  it('orders by ISO date descending (most recent first) by default', () => {
    const sorted = sortMeetings([mJan, mFeb]);
    expect(sorted.map((m) => m.id)).toEqual(['m-feb', 'm-jan']);
  });

  it('orders by ISO date ascending (oldest first) when direction is asc', () => {
    const sorted = sortMeetings([mFeb, mJan], 'asc');
    expect(sorted.map((m) => m.id)).toEqual(['m-jan', 'm-feb']);
  });

  it('tie-breaks same-date meetings by meetingTypeName ascending case-insensitively', () => {
    const sortedDesc = sortMeetings([mMarB, mMarA], 'desc');
    expect(sortedDesc.map((m) => m.id)).toEqual(['m-mar-a', 'm-mar-b']);

    const sortedAsc = sortMeetings([mMarB, mMarA], 'asc');
    expect(sortedAsc.map((m) => m.id)).toEqual(['m-mar-a', 'm-mar-b']);
  });

  it('tie-breaks same-date and same-type meetings by id ascending', () => {
    const sorted = sortMeetings([mMarSameType1, mMarSameType2], 'desc');
    expect(sorted.map((m) => m.id)).toEqual(['m-mar-1', 'm-mar-2']);
  });

  it('does not mutate the source array', () => {
    const list = [mJan, mFeb];
    const copy = [...list];
    sortMeetings(list);
    expect(list).toEqual(copy);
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

  it('normalizes empty notes to null and defaults attendanceMode to NAMED', async () => {
    const { store, meetings } = createFakeStore();
    const repository = createMeetingRepository(store);

    const created = await repository.create({
      meetingTypeId: activeType.id,
      date: '2026-01-10',
      notes: '   ',
    });

    expect(meetings[0]?.notes).toBeNull();
    expect(meetings[0]?.attendanceMode).toBe('NAMED');
    expect(created.attendanceMode).toBe('NAMED');
  });

  it('creates a meeting with explicit HEADCOUNT mode', async () => {
    const { store, meetings } = createFakeStore();
    const repository = createMeetingRepository(store);

    const created = await repository.create({
      meetingTypeId: activeType.id,
      date: '2026-01-10',
      attendanceMode: 'HEADCOUNT',
    });

    expect(meetings[0]?.attendanceMode).toBe('HEADCOUNT');
    expect(created).toMatchObject({
      attendanceMode: 'HEADCOUNT',
      recorded: false,
      presentCount: 0,
      headcount: null,
    });
  });

  it('derives recorded status and totals for headcount meetings including confirmed zero', async () => {
    const { store } = createFakeStore({
      meetings: [
        meeting({ id: 'hc-1', date: '2026-01-10', attendanceMode: 'HEADCOUNT' }),
        meeting({ id: 'hc-2', date: '2026-01-15', attendanceMode: 'HEADCOUNT' }),
        meeting({ id: 'hc-3', date: '2026-01-20', attendanceMode: 'HEADCOUNT' }),
      ],
      headcounts: {
        'hc-1': {
          meetingId: 'hc-1',
          brothers: 32,
          sisters: 41,
          confirmedByName: 'Alice',
          confirmedAt: '2026-01-10T10:00:00.000Z',
        },
        'hc-2': {
          meetingId: 'hc-2',
          brothers: 0,
          sisters: 0,
          confirmedByName: 'Bob',
          confirmedAt: '2026-01-15T10:00:00.000Z',
        },
      },
    });
    const repository = createMeetingRepository(store);

    const listed = await repository.list();
    expect(listed.map((item) => item.id)).toEqual(['hc-3', 'hc-2', 'hc-1']);
    expect(listed[0]).toMatchObject({
      recorded: false,
      presentCount: 0,
      headcount: null,
    });
    expect(listed[1]).toMatchObject({
      recorded: true,
      presentCount: 0,
      headcount: {
        brothers: 0,
        sisters: 0,
        total: 0,
        confirmedByName: 'Bob',
      },
    });
    expect(listed[2]).toMatchObject({
      recorded: true,
      presentCount: 73,
      headcount: {
        brothers: 32,
        sisters: 41,
        total: 73,
        confirmedByName: 'Alice',
      },
    });
  });

  it('allows changing attendance mode on an empty meeting in either direction', async () => {
    const { store } = createFakeStore({
      meetings: [meeting({ id: 'm1', attendanceMode: 'NAMED' })],
    });
    const repository = createMeetingRepository(store);

    const toHeadcount = await repository.update('m1', {
      meetingTypeId: activeType.id,
      date: '2026-01-10',
      attendanceMode: 'HEADCOUNT',
    });
    expect(toHeadcount.attendanceMode).toBe('HEADCOUNT');

    const backToNamed = await repository.update('m1', {
      meetingTypeId: activeType.id,
      date: '2026-01-10',
      attendanceMode: 'NAMED',
    });
    expect(backToNamed.attendanceMode).toBe('NAMED');
  });

  it('rejects changing mode on a recorded named meeting while allowing other edits', async () => {
    const { store } = createFakeStore({
      meetings: [meeting({ id: 'm1', attendanceMode: 'NAMED' })],
      attendance: {
        m1: [{ id: 'm1#saint-1', saintId: 'saint-1' }],
      },
    });
    const repository = createMeetingRepository(store);

    await expect(
      repository.update('m1', {
        meetingTypeId: activeType.id,
        date: '2026-01-10',
        attendanceMode: 'HEADCOUNT',
      }),
    ).rejects.toThrowError(MODE_CHANGE_BLOCKED_MESSAGE);

    const updated = await repository.update('m1', {
      meetingTypeId: activeType.id,
      date: '2026-01-11',
      attendanceMode: 'NAMED',
    });
    expect(updated.date).toBe('2026-01-11');
    expect(updated.attendanceMode).toBe('NAMED');
  });

  it('rejects changing mode on a recorded headcount meeting including confirmed zero', async () => {
    const { store } = createFakeStore({
      meetings: [meeting({ id: 'm1', attendanceMode: 'HEADCOUNT' })],
      headcounts: {
        m1: {
          meetingId: 'm1',
          brothers: 0,
          sisters: 0,
          confirmedByName: 'Alice',
          confirmedAt: '2026-01-10T10:00:00.000Z',
        },
      },
    });
    const repository = createMeetingRepository(store);

    await expect(
      repository.update('m1', {
        meetingTypeId: activeType.id,
        date: '2026-01-10',
        attendanceMode: 'NAMED',
      }),
    ).rejects.toThrowError(MODE_CHANGE_BLOCKED_MESSAGE);
  });

  it('deletes headcount row before deleting a headcount meeting', async () => {
    const { store, meetings, headcounts, calls } = createFakeStore({
      meetings: [meeting({ id: 'hc-1', attendanceMode: 'HEADCOUNT' })],
      headcounts: {
        'hc-1': {
          meetingId: 'hc-1',
          brothers: 10,
          sisters: 12,
          confirmedByName: 'Alice',
          confirmedAt: '2026-01-10T10:00:00.000Z',
        },
      },
    });
    const repository = createMeetingRepository(store);

    await repository.remove('hc-1');

    expect(calls).toEqual(['deleteHeadcount:hc-1', 'deleteMeeting:hc-1']);
    expect(meetings).toHaveLength(0);
    expect(headcounts.size).toBe(0);
  });
});

describe('meeting domain & legacy mode mapping', () => {
  it('defaults attendanceMode to NAMED in meetingInputSchema', () => {
    const parsed = meetingInputSchema.parse({
      meetingTypeId: 'type-1',
      date: '2026-01-10',
    });
    expect(parsed.attendanceMode).toBe('NAMED');
  });

  it('reads missing or null attendanceMode as NAMED', async () => {
    expect(normalizeAttendanceMode(undefined)).toBe('NAMED');
    expect(normalizeAttendanceMode(null)).toBe('NAMED');
    expect(normalizeAttendanceMode('HEADCOUNT')).toBe('HEADCOUNT');

    const fakeClient = {
      models: {
        Meeting: {
          list: vi.fn(async () => ({
            data: [
              {
                id: 'legacy-1',
                meetingTypeId: 'type-1',
                date: '2025-12-01',
                notes: null,
                attendanceMode: null,
              },
              {
                id: 'hc-1',
                meetingTypeId: 'type-1',
                date: '2026-01-01',
                notes: null,
                attendanceMode: 'HEADCOUNT',
              },
            ],
            nextToken: null,
          })),
          get: vi.fn(async () => ({
            data: {
              id: 'legacy-1',
              meetingTypeId: 'type-1',
              date: '2025-12-01',
              notes: null,
            },
          })),
        },
      },
    } as unknown as DataClient;

    const store = createAmplifyMeetingStore(fakeClient);
    const listed = await store.list();
    expect(listed[0]?.attendanceMode).toBe('NAMED');
    expect(listed[1]?.attendanceMode).toBe('HEADCOUNT');

    const found = await store.find('legacy-1');
    expect(found?.attendanceMode).toBe('NAMED');
  });
});
