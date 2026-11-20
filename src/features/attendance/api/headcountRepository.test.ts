import { describe, expect, it, vi } from 'vitest';
import { RepositoryError } from '@/shared/data/errors';
import { createHeadcountRepository } from './headcountRepository';
import type { HeadcountRow, HeadcountStore } from './headcountStore';

function createFakeStore(initial?: HeadcountRow) {
  let row: HeadcountRow | undefined = initial ? { ...initial } : undefined;
  const calls: string[] = [];

  const store: HeadcountStore = {
    async get(meetingId) {
      calls.push(`get:${meetingId}`);
      return row && row.meetingId === meetingId ? { ...row } : undefined;
    },
    async create(data) {
      calls.push(`create:${data.meetingId}`);
      if (row && row.meetingId === data.meetingId) {
        throw new RepositoryError('The conditional request failed', {
          code: 'DynamoDB:ConditionalCheckFailedException',
        });
      }
      row = { ...data };
      return { ...row };
    },
    async update(data) {
      calls.push(`update:${data.meetingId}`);
      row = { ...data };
      return { ...row };
    },
  };

  return {
    store,
    calls,
    getRow: () => (row ? { ...row } : undefined),
    setRow: (next: HeadcountRow | undefined) => {
      row = next ? { ...next } : undefined;
    },
  };
}

describe('createHeadcountRepository', () => {
  it('creates a headcount row on first confirm with total, user, and timestamp', async () => {
    const fake = createFakeStore();
    const repo = createHeadcountRepository(fake.store, {
      getConfirmingUserName: async () => 'operator@example.com',
      now: () => new Date('2026-04-05T10:15:00.000Z'),
    });

    expect(await repo.get('meeting-1')).toBeUndefined();

    const confirmed = await repo.confirm('meeting-1', {
      brothers: 25,
      sisters: 30,
    });

    expect(confirmed).toEqual({
      meetingId: 'meeting-1',
      brothers: 25,
      sisters: 30,
      total: 55,
      confirmedByName: 'operator@example.com',
      confirmedAt: '2026-04-05T10:15:00.000Z',
    });
    expect(fake.calls).toEqual([
      'get:meeting-1',
      'get:meeting-1',
      'create:meeting-1',
    ]);
    expect(await repo.get('meeting-1')).toEqual(confirmed);
  });

  it('replaces existing values via update on subsequent confirmation', async () => {
    const fake = createFakeStore({
      meetingId: 'meeting-1',
      brothers: 10,
      sisters: 15,
      confirmedByName: 'alice@example.com',
      confirmedAt: '2026-04-05T10:00:00.000Z',
    });
    const repo = createHeadcountRepository(fake.store, {
      getConfirmingUserName: async () => 'bob@example.com',
      now: () => new Date('2026-04-05T10:30:00.000Z'),
    });

    const confirmed = await repo.confirm('meeting-1', {
      brothers: 18,
      sisters: 22,
    });

    expect(confirmed).toEqual({
      meetingId: 'meeting-1',
      brothers: 18,
      sisters: 22,
      total: 40,
      confirmedByName: 'bob@example.com',
      confirmedAt: '2026-04-05T10:30:00.000Z',
    });
    expect(fake.calls).toEqual(['get:meeting-1', 'update:meeting-1']);
  });

  it('keeps headcount unchanged when repeating an identical confirmation', async () => {
    const fake = createFakeStore();
    const repo = createHeadcountRepository(fake.store, {
      getConfirmingUserName: async () => 'alice@example.com',
      now: () => new Date('2026-04-05T10:00:00.000Z'),
    });

    const first = await repo.confirm('meeting-1', { brothers: 12, sisters: 14 });
    const second = await repo.confirm('meeting-1', { brothers: 12, sisters: 14 });

    expect(second).toEqual(first);
    expect(fake.getRow()).toMatchObject({ brothers: 12, sisters: 14 });
  });

  it('falls back to update when a concurrent create races first', async () => {
    const calls: string[] = [];
    const store: HeadcountStore = {
      get: vi.fn(async () => {
        calls.push('get');
        return undefined;
      }),
      create: vi.fn(async () => {
        calls.push('create');
        throw new RepositoryError('The conditional request failed', {
          code: 'DynamoDB:ConditionalCheckFailedException',
        });
      }),
      update: vi.fn(async (data) => {
        calls.push('update');
        return { ...data };
      }),
    };

    const repo = createHeadcountRepository(store, {
      getConfirmingUserName: async () => 'bob@example.com',
      now: () => new Date('2026-04-05T10:45:00.000Z'),
    });

    const result = await repo.confirm('meeting-1', { brothers: 40, sisters: 50 });

    expect(calls).toEqual(['get', 'create', 'update']);
    expect(result).toMatchObject({
      meetingId: 'meeting-1',
      brothers: 40,
      sisters: 50,
      total: 90,
      confirmedByName: 'bob@example.com',
    });
  });

  it('accepts zero brothers and zero sisters as a valid headcount', async () => {
    const fake = createFakeStore();
    const repo = createHeadcountRepository(fake.store, {
      getConfirmingUserName: async () => 'admin@example.com',
      now: () => new Date('2026-04-05T10:00:00.000Z'),
    });

    const result = await repo.confirm('meeting-1', { brothers: 0, sisters: 0 });
    expect(result).toMatchObject({ brothers: 0, sisters: 0, total: 0 });
  });

  it('rejects negative, decimal, and non-numeric values', async () => {
    const fake = createFakeStore();
    const repo = createHeadcountRepository(fake.store);

    await expect(
      repo.confirm('meeting-1', { brothers: -1, sisters: 5 }),
    ).rejects.toThrowError(/Brothers must be 0 or more/i);

    await expect(
      repo.confirm('meeting-1', { brothers: 5, sisters: -2 }),
    ).rejects.toThrowError(/Sisters must be 0 or more/i);

    await expect(
      repo.confirm('meeting-1', { brothers: 3.5, sisters: 5 }),
    ).rejects.toThrowError(/Brothers must be a whole number/i);

    await expect(
      repo.confirm('meeting-1', { brothers: 5, sisters: 2.1 }),
    ).rejects.toThrowError(/Sisters must be a whole number/i);

    await expect(
      repo.confirm('meeting-1', {
        brothers: Number.NaN,
        sisters: 5,
      }),
    ).rejects.toThrowError(/Brothers must be a non-negative whole number/i);

    await expect(
      repo.confirm('meeting-1', {
        brothers: 5,
        sisters: 'abc' as unknown as number,
      }),
    ).rejects.toThrowError(/Sisters must be a non-negative whole number/i);

    expect(fake.calls).toEqual([]);
  });
});
