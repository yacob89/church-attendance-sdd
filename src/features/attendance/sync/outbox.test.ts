import { describe, expect, it } from 'vitest';
import {
  getTotalUnsavedCount,
  hasAnyUnsavedChanges,
  outboxStorageKey,
  readOutbox,
  removeOutboxEntryIfMatching,
  setOutboxIntent,
  writeOutbox,
  type StorageLike,
} from './outbox';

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

describe('attendance outbox', () => {
  it('writes synchronously and restores entries across reloads', () => {
    const storage = createMemoryStorage();

    const written = setOutboxIntent('meeting-1', 'saint-1', 'present', {
      storage,
      now: 1_000,
    });

    expect(written).toEqual({
      'saint-1': { intent: 'present', updatedAt: 1_000 },
    });
    expect(readOutbox('meeting-1', storage)).toEqual({
      'saint-1': { intent: 'present', updatedAt: 1_000 },
    });
    expect(hasAnyUnsavedChanges(storage)).toBe(true);
    expect(getTotalUnsavedCount(storage)).toBe(1);
  });

  it('overwrites intent on repeated taps (mark, unmark, mark)', () => {
    const storage = createMemoryStorage();

    setOutboxIntent('meeting-1', 'saint-1', 'present', { storage, now: 100 });
    setOutboxIntent('meeting-1', 'saint-1', 'absent', { storage, now: 200 });
    const finalMap = setOutboxIntent('meeting-1', 'saint-1', 'present', {
      storage,
      now: 300,
    });

    expect(finalMap).toEqual({
      'saint-1': { intent: 'present', updatedAt: 300 },
    });
    expect(readOutbox('meeting-1', storage)).toEqual(finalMap);
  });

  it('only removes an entry when intent and timestamp still match', () => {
    const storage = createMemoryStorage();

    setOutboxIntent('meeting-1', 'saint-1', 'present', { storage, now: 100 });
    setOutboxIntent('meeting-1', 'saint-1', 'absent', { storage, now: 200 });

    const stale = removeOutboxEntryIfMatching(
      'meeting-1',
      'saint-1',
      'present',
      100,
      storage,
    );
    expect(stale.removed).toBe(false);
    expect(stale.entries['saint-1']).toEqual({
      intent: 'absent',
      updatedAt: 200,
    });

    const current = removeOutboxEntryIfMatching(
      'meeting-1',
      'saint-1',
      'absent',
      200,
      storage,
    );
    expect(current.removed).toBe(true);
    expect(current.entries).toEqual({});
    expect(storage.getItem(outboxStorageKey('meeting-1'))).toBeNull();
  });

  it('handles corrupt or missing storage safely', () => {
    const storage = createMemoryStorage();
    storage.setItem(outboxStorageKey('meeting-1'), '{not valid json');

    expect(readOutbox('meeting-1', storage)).toEqual({});
    expect(readOutbox('meeting-1', undefined)).toEqual({});
    expect(getTotalUnsavedCount(undefined)).toBe(0);

    storage.setItem(
      outboxStorageKey('meeting-2'),
      JSON.stringify({
        good: { intent: 'present', updatedAt: 10 },
        badIntent: { intent: 'maybe', updatedAt: 10 },
        badTime: { intent: 'absent', updatedAt: 'nope' },
      }),
    );

    expect(readOutbox('meeting-2', storage)).toEqual({
      good: { intent: 'present', updatedAt: 10 },
    });
  });

  it('counts unsaved entries across multiple meetings', () => {
    const storage = createMemoryStorage();
    writeOutbox(
      'meeting-1',
      {
        'saint-1': { intent: 'present', updatedAt: 1 },
        'saint-2': { intent: 'absent', updatedAt: 2 },
      },
      storage,
    );
    writeOutbox(
      'meeting-2',
      { 'saint-3': { intent: 'present', updatedAt: 3 } },
      storage,
    );

    expect(getTotalUnsavedCount(storage)).toBe(3);
  });
});
