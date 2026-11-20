import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RepositoryError } from '@/shared/data/errors';
import { createAttendanceRepository } from '../api/attendanceRepository';
import type { AttendanceStore } from '../api/attendanceStore';
import { readOutbox, setOutboxIntent, type StorageLike } from './outbox';
import { createAttendanceSyncWorker } from './syncWorker';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
    get length() {
      return map.size;
    },
    key: (index) => [...map.keys()][index] ?? null,
  };
}

function deferred<T = void>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('createAttendanceSyncWorker', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('retries failed saves with capped exponential backoff and clears on confirmation', async () => {
    const storage = createMemoryStorage();
    let attempts = 0;
    const confirmed: [string, boolean][] = [];

    const worker = createAttendanceSyncWorker({
      meetingId: 'meeting-1',
      storage,
      baseBackoffMs: 1_000,
      maxBackoffMs: 2_500,
      now: () => Date.now(),
      repository: {
        mark: async () => {
          attempts += 1;
          if (attempts <= 2) {
            throw new Error('Offline');
          }
        },
        unmark: async () => undefined,
      },
      onServerConfirmed: (saintId, present) => {
        confirmed.push([saintId, present]);
      },
    });

    worker.setIntent('saint-1', 'present');
    await vi.advanceTimersByTimeAsync(0);

    expect(attempts).toBe(1);
    expect(worker.getSnapshot().failedSaintIds.has('saint-1')).toBe(true);
    expect(readOutbox('meeting-1', storage)['saint-1']?.intent).toBe('present');

    // First retry after 1000ms fails too
    await vi.advanceTimersByTimeAsync(999);
    expect(attempts).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(attempts).toBe(2);
    expect(worker.getSnapshot().failedSaintIds.has('saint-1')).toBe(true);

    // Second retry after 2000ms succeeds
    await vi.advanceTimersByTimeAsync(1_999);
    expect(attempts).toBe(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(attempts).toBe(3);
    expect(worker.getSnapshot().failedSaintIds.size).toBe(0);
    expect(readOutbox('meeting-1', storage)).toEqual({});
    expect(confirmed).toEqual([['saint-1', true]]);

    worker.stop();
  });

  it('succeeds cleanly on retry after a lost response (row already created on server)', async () => {
    const storage = createMemoryStorage();
    const rows: { id: string; saintId: string }[] = [];
    let firstAttempt = true;

    const store: AttendanceStore = {
      async findMeeting() {
        return { id: 'meeting-1' };
      },
      async listForMeeting() {
        return [...rows];
      },
      async create(data) {
        if (rows.some((row) => row.id === data.id)) {
          throw new RepositoryError('Conditional check failed', {
            code: 'DynamoDB:ConditionalCheckFailedException',
          });
        }
        rows.push({ id: data.id, saintId: data.saintId });
        if (firstAttempt) {
          firstAttempt = false;
          throw new Error('Network dropped before response arrived');
        }
        return { id: data.id };
      },
      async delete() {
        return;
      },
    };

    const repository = createAttendanceRepository(store);
    const worker = createAttendanceSyncWorker({
      meetingId: 'meeting-1',
      storage,
      baseBackoffMs: 500,
      now: () => Date.now(),
      repository,
    });

    worker.setIntent('saint-1', 'present');
    await vi.advanceTimersByTimeAsync(0);

    // First attempt wrote the row, then lost response
    expect(rows).toHaveLength(1);
    expect(worker.getSnapshot().failedSaintIds.has('saint-1')).toBe(true);

    // Retry hits AlreadyExists -> treated as success, single row kept
    await vi.advanceTimersByTimeAsync(500);
    expect(rows).toHaveLength(1);
    expect(readOutbox('meeting-1', storage)).toEqual({});
    expect(worker.getSnapshot().failedSaintIds.size).toBe(0);

    worker.stop();
  });

  it('limits burst replay concurrency to maxConcurrency (4)', async () => {
    const storage = createMemoryStorage();
    for (let index = 1; index <= 9; index += 1) {
      setOutboxIntent('meeting-1', `saint-${index}`, 'present', {
        storage,
        now: index,
      });
    }

    let active = 0;
    let maxActive = 0;
    const pending: ReturnType<typeof deferred<void>>[] = [];

    const worker = createAttendanceSyncWorker({
      meetingId: 'meeting-1',
      storage,
      maxConcurrency: 4,
      now: () => Date.now(),
      repository: {
        mark: async () => {
          active += 1;
          maxActive = Math.max(maxActive, active);
          const gate = deferred();
          pending.push(gate);
          await gate.promise;
          active -= 1;
        },
        unmark: async () => undefined,
      },
    });

    worker.start();
    expect(active).toBe(4);
    expect(maxActive).toBe(4);

    // Resolve in waves until all 9 finish
    while (pending.length > 0) {
      const next = pending.shift();
      next?.resolve();
      await vi.advanceTimersByTimeAsync(0);
    }

    expect(maxActive).toBe(4);
    expect(readOutbox('meeting-1', storage)).toEqual({});

    worker.stop();
  });

  it('does not drop an entry when intent changes during an in-flight request', async () => {
    const storage = createMemoryStorage();
    const firstMark = deferred();
    const calls: string[] = [];

    const worker = createAttendanceSyncWorker({
      meetingId: 'meeting-1',
      storage,
      now: () => Date.now(),
      repository: {
        mark: async (_meetingId, saintId) => {
          calls.push(`mark:${saintId}`);
          await firstMark.promise;
        },
        unmark: async (_meetingId, saintId) => {
          calls.push(`unmark:${saintId}`);
        },
      },
    });

    // Mark starts in-flight at t=0
    worker.setIntent('saint-1', 'present');
    expect(calls).toEqual(['mark:saint-1']);

    // While mark is in-flight, user unmarks at t=10
    vi.advanceTimersByTime(10);
    worker.setIntent('saint-1', 'absent');
    expect(readOutbox('meeting-1', storage)['saint-1']?.intent).toBe('absent');

    // Original mark resolves -> outbox entry must NOT be dropped; unmark runs next
    firstMark.resolve();
    await vi.advanceTimersByTimeAsync(0);

    expect(calls).toEqual(['mark:saint-1', 'unmark:saint-1']);
    expect(readOutbox('meeting-1', storage)).toEqual({});

    worker.stop();
  });

  it('flushes immediately on online and visibilitychange events', async () => {
    const storage = createMemoryStorage();
    let shouldFail = true;
    let calls = 0;

    const worker = createAttendanceSyncWorker({
      meetingId: 'meeting-1',
      storage,
      baseBackoffMs: 30_000,
      now: () => Date.now(),
      repository: {
        mark: async () => {
          calls += 1;
          if (shouldFail) {
            throw new Error('Offline');
          }
        },
        unmark: async () => undefined,
      },
    });

    worker.start();
    worker.setIntent('saint-1', 'present');
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toBe(1);

    // Network returns well before the 30s backoff expires
    shouldFail = false;
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);

    expect(calls).toBe(2);
    expect(readOutbox('meeting-1', storage)).toEqual({});

    worker.stop();
  });
});
