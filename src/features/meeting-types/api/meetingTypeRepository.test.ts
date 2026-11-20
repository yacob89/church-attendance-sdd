import { describe, expect, it } from 'vitest';
import { sortMeetingTypes, type MeetingTypeRecord } from '../domain/meetingType';
import { createMeetingTypeRepository } from './meetingTypeRepository';
import type { MeetingTypeStore } from './meetingTypeStore';

function createFakeStore(
  initial: MeetingTypeRecord[] = [],
  meetingCounts: Record<string, number> = {},
) {
  const types = initial.map((type) => ({ ...type }));
  const calls: string[] = [];
  let nextId = initial.length + 1;

  const store: MeetingTypeStore = {
    async list() {
      return [...types];
    },
    async findByNameKey(nameKey) {
      return types.find((type) => type.nameKey === nameKey);
    },
    async create(data) {
      const type = { id: `type-${nextId++}`, ...data, isActive: true };
      types.push(type);
      calls.push(`create:${type.id}`);
      return type;
    },
    async update(id, data) {
      const index = types.findIndex((type) => type.id === id);
      const current = types[index];
      const type = { id, ...data, isActive: current?.isActive ?? true };
      if (index >= 0) {
        types[index] = type;
      }
      calls.push(`update:${id}`);
      return type;
    },
    async setActive(id, isActive) {
      const type = types.find((entry) => entry.id === id);
      if (type) {
        type.isActive = isActive;
      }
      calls.push(`setActive:${id}:${isActive}`);
    },
    async delete(id) {
      const index = types.findIndex((type) => type.id === id);
      if (index >= 0) {
        types.splice(index, 1);
      }
      calls.push(`delete:${id}`);
    },
    async countMeetingsForType(typeId) {
      calls.push(`countMeetings:${typeId}`);
      return meetingCounts[typeId] ?? 0;
    },
  };

  return { store, types, calls };
}

describe('createMeetingTypeRepository', () => {
  it('creates a normalized type', async () => {
    const { store } = createFakeStore();
    const repository = createMeetingTypeRepository(store);

    const created = await repository.create({
      name: '  Lord\'s Table ',
      description: '  Sunday gathering ',
    });

    expect(created).toMatchObject({
      name: "Lord's Table",
      nameKey: "lord's table",
      description: 'Sunday gathering',
      isActive: true,
    });
  });

  it('rejects a duplicate name regardless of case', async () => {
    const { store } = createFakeStore([
      {
        id: 'type-1',
        name: 'Prayer',
        nameKey: 'prayer',
        description: null,
        isActive: true,
      },
    ]);
    const repository = createMeetingTypeRepository(store);

    await expect(
      repository.create({ name: ' prayer ' }),
    ).rejects.toThrowError('A meeting type named "Prayer" already exists.');
  });

  it('rejects a rename that collides with another type', async () => {
    const { store } = createFakeStore([
      {
        id: 'type-1',
        name: 'Prayer',
        nameKey: 'prayer',
        description: null,
        isActive: true,
      },
      {
        id: 'type-2',
        name: 'Youth',
        nameKey: 'youth',
        description: null,
        isActive: true,
      },
    ]);
    const repository = createMeetingTypeRepository(store);

    await expect(
      repository.update('type-1', { name: 'youth' }),
    ).rejects.toThrowError('A meeting type named "Youth" already exists.');
  });

  it('retires and reactivates through the active flag', async () => {
    const { store, calls } = createFakeStore([
      {
        id: 'type-1',
        name: 'Prayer',
        nameKey: 'prayer',
        description: null,
        isActive: true,
      },
    ]);
    const repository = createMeetingTypeRepository(store);

    await repository.retire('type-1');
    await repository.reactivate('type-1');

    expect(calls).toEqual([
      'setActive:type-1:false',
      'setActive:type-1:true',
    ]);
  });

  it('deletes an unused type', async () => {
    const { store, types, calls } = createFakeStore([
      {
        id: 'type-1',
        name: 'Prayer',
        nameKey: 'prayer',
        description: null,
        isActive: true,
      },
    ]);
    const repository = createMeetingTypeRepository(store);

    await repository.remove('type-1');

    expect(calls).toEqual(['countMeetings:type-1', 'delete:type-1']);
    expect(types).toHaveLength(0);
  });

  it('blocks deletion when meetings reference the type', async () => {
    const { store, types, calls } = createFakeStore(
      [
        {
          id: 'type-1',
          name: 'Prayer',
          nameKey: 'prayer',
          description: null,
          isActive: true,
        },
      ],
      { 'type-1': 3 },
    );
    const repository = createMeetingTypeRepository(store);

    await expect(repository.remove('type-1')).rejects.toThrowError(
      'This meeting type is used by at least one meeting. Retire it instead.',
    );
    expect(calls).toEqual(['countMeetings:type-1']);
    expect(types).toHaveLength(1);
  });

  it('rejects a missing name', async () => {
    const { store } = createFakeStore();
    const repository = createMeetingTypeRepository(store);

    await expect(repository.create({ name: '  ' })).rejects.toThrowError(
      'Meeting type name is required.',
    );
  });
});

describe('sortMeetingTypes', () => {
  const prayer: MeetingTypeRecord = {
    id: 'type-prayer',
    name: 'Prayer',
    nameKey: 'prayer',
    description: null,
    isActive: true,
  };
  const table: MeetingTypeRecord = {
    id: 'type-table',
    name: "Lord's Table",
    nameKey: "lord's table",
    description: null,
    isActive: true,
  };
  const gospel: MeetingTypeRecord = {
    id: 'type-gospel',
    name: 'gospel',
    nameKey: 'gospel',
    description: null,
    isActive: true,
  };

  it('sorts meeting types ascending by name case-insensitively by default', () => {
    const sorted = sortMeetingTypes([prayer, table, gospel]);
    expect(sorted.map((t) => t.id)).toEqual(['type-gospel', 'type-table', 'type-prayer']);
  });

  it('sorts meeting types descending when direction is desc', () => {
    const sorted = sortMeetingTypes([prayer, table, gospel], 'desc');
    expect(sorted.map((t) => t.id)).toEqual(['type-prayer', 'type-table', 'type-gospel']);
  });

  it('does not mutate the source array', () => {
    const list = [prayer, gospel];
    const copy = [...list];
    sortMeetingTypes(list);
    expect(list).toEqual(copy);
  });

  it('breaks ties deterministically by id', () => {
    const type1: MeetingTypeRecord = {
      id: 'type-2',
      name: 'Workshop',
      nameKey: 'workshop',
      description: null,
      isActive: true,
    };
    const type2: MeetingTypeRecord = {
      id: 'type-1',
      name: 'Workshop',
      nameKey: 'workshop',
      description: null,
      isActive: true,
    };
    const sorted = sortMeetingTypes([type1, type2], 'desc');
    expect(sorted.map((t) => t.id)).toEqual(['type-1', 'type-2']);
  });
});
