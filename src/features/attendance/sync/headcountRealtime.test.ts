import { describe, expect, it, vi } from 'vitest';
import type { HeadcountRepository } from '../api/headcountRepository';
import type { HeadcountRecord } from '../domain/headcount';
import {
  clearHeadcountDraft,
  readHeadcountDraft,
  writeHeadcountDraft,
} from './headcountDraft';
import {
  createLiveHeadcountController,
  type HeadcountChangeEvent,
  type HeadcountSubscriptionSource,
} from './headcountRealtime';
import type { StorageLike } from './outbox';

function createMemoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    key(index) {
      return [...data.keys()][index] ?? null;
    },
    getItem(key) {
      return data.get(key) ?? null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
    removeItem(key) {
      data.delete(key);
    },
  };
}

function createMockSubscriptions() {
  let listener: ((event: HeadcountChangeEvent) => void) | undefined;
  let reconnectListener: (() => void) | undefined;
  const unsubscribe = vi.fn();

  const source: HeadcountSubscriptionSource = {
    subscribe: vi.fn((_meetingId, onEvent, onReconnect) => {
      listener = onEvent;
      reconnectListener = onReconnect;
      return unsubscribe;
    }),
  };

  return {
    source,
    emit: (event: HeadcountChangeEvent) => listener?.(event),
    reconnect: () => reconnectListener?.(),
    unsubscribe,
  };
}

describe('headcountDraft storage', () => {
  it('persists, restores, and clears per-meeting drafts', () => {
    const storage = createMemoryStorage();

    expect(readHeadcountDraft('meeting-1', storage)).toBeNull();

    writeHeadcountDraft(
      'meeting-1',
      { brothers: '14', sisters: '19' },
      storage,
    );
    writeHeadcountDraft('meeting-2', { brothers: '5', sisters: '7' }, storage);

    expect(readHeadcountDraft('meeting-1', storage)).toEqual({
      brothers: '14',
      sisters: '19',
    });
    expect(readHeadcountDraft('meeting-2', storage)).toEqual({
      brothers: '5',
      sisters: '7',
    });

    clearHeadcountDraft('meeting-1', storage);
    expect(readHeadcountDraft('meeting-1', storage)).toBeNull();
    expect(readHeadcountDraft('meeting-2', storage)).toEqual({
      brothers: '5',
      sisters: '7',
    });
  });
});

describe('createLiveHeadcountController', () => {
  it('restores a saved local draft after reload and clears it on confirm', async () => {
    const storage = createMemoryStorage();
    const subs = createMockSubscriptions();
    const serverRow: HeadcountRecord = {
      meetingId: 'meeting-1',
      brothers: 10,
      sisters: 12,
      total: 22,
      confirmedByName: 'alice@example.com',
      confirmedAt: '2026-04-05T10:00:00.000Z',
    };
    const confirmedRow: HeadcountRecord = {
      meetingId: 'meeting-1',
      brothers: 18,
      sisters: 21,
      total: 39,
      confirmedByName: 'bob@example.com',
      confirmedAt: '2026-04-05T10:10:00.000Z',
    };

    const repository: HeadcountRepository = {
      get: vi.fn(async () => serverRow),
      confirm: vi.fn(async () => confirmedRow),
    };

    // First session: user types numbers without confirming
    const firstController = createLiveHeadcountController({
      meetingId: 'meeting-1',
      repository,
      subscriptions: subs.source,
      storage,
      resyncIntervalMs: 0,
    });
    firstController.start();
    await vi.waitFor(() => {
      expect(firstController.getState().hasLoadedOnce).toBe(true);
    });

    firstController.setField('brothers', '18');
    firstController.setField('sisters', '21');
    expect(firstController.getState().hasUnconfirmedDraft).toBe(true);
    expect(firstController.getState().confirmed).toEqual(serverRow);
    firstController.stop();

    // Simulated reload: new controller restores draft from storage while confirmed stays serverRow
    const secondController = createLiveHeadcountController({
      meetingId: 'meeting-1',
      repository,
      subscriptions: subs.source,
      storage,
      resyncIntervalMs: 0,
    });
    expect(secondController.getState().brothersInput).toBe('18');
    expect(secondController.getState().sistersInput).toBe('21');
    expect(secondController.getState().hasUnconfirmedDraft).toBe(true);

    secondController.start();
    await vi.waitFor(() => {
      expect(secondController.getState().hasLoadedOnce).toBe(true);
    });
    expect(secondController.getState().confirmed).toEqual(serverRow);
    expect(secondController.getState().brothersInput).toBe('18');
    expect(secondController.getState().sistersInput).toBe('21');

    // Confirm clears draft and updates confirmed
    await secondController.confirm();
    expect(repository.confirm).toHaveBeenCalledWith('meeting-1', {
      brothers: 18,
      sisters: 21,
    });
    expect(readHeadcountDraft('meeting-1', storage)).toBeNull();
    expect(secondController.getState()).toMatchObject({
      confirmed: confirmedRow,
      draft: null,
      brothersInput: '18',
      sistersInput: '21',
      hasUnconfirmedDraft: false,
    });

    secondController.stop();
  });

  it('updates confirmed values from another user without touching the local draft', async () => {
    const storage = createMemoryStorage();
    const subs = createMockSubscriptions();
    const repository: HeadcountRepository = {
      get: vi.fn(async () => undefined),
      confirm: vi.fn(),
    };

    const controller = createLiveHeadcountController({
      meetingId: 'meeting-1',
      repository,
      subscriptions: subs.source,
      storage,
      resyncIntervalMs: 0,
    });

    controller.start();
    await vi.waitFor(() => {
      expect(controller.getState().hasLoadedOnce).toBe(true);
    });

    // Local user begins typing a draft
    controller.setField('brothers', '30');
    controller.setField('sisters', '35');

    // Another user confirms different numbers via subscription
    const remoteConfirmed: HeadcountRecord = {
      meetingId: 'meeting-1',
      brothers: 25,
      sisters: 28,
      total: 53,
      confirmedByName: 'other@example.com',
      confirmedAt: '2026-04-05T10:20:00.000Z',
    };
    subs.emit({ type: 'upsert', headcount: remoteConfirmed });

    expect(controller.getState()).toMatchObject({
      confirmed: remoteConfirmed,
      brothersInput: '30',
      sistersInput: '35',
      hasUnconfirmedDraft: true,
    });
    expect(readHeadcountDraft('meeting-1', storage)).toEqual({
      brothers: '30',
      sisters: '35',
    });

    controller.stop();
  });

  it('reflects remote confirmations directly in inputs when no local draft exists', async () => {
    const storage = createMemoryStorage();
    const subs = createMockSubscriptions();
    const repository: HeadcountRepository = {
      get: vi.fn(async () => undefined),
      confirm: vi.fn(),
    };

    const controller = createLiveHeadcountController({
      meetingId: 'meeting-1',
      repository,
      subscriptions: subs.source,
      storage,
      resyncIntervalMs: 0,
    });

    controller.start();
    await vi.waitFor(() => {
      expect(controller.getState().hasLoadedOnce).toBe(true);
    });

    const remoteConfirmed: HeadcountRecord = {
      meetingId: 'meeting-1',
      brothers: 42,
      sisters: 48,
      total: 90,
      confirmedByName: 'other@example.com',
      confirmedAt: '2026-04-05T10:25:00.000Z',
    };
    subs.emit({ type: 'upsert', headcount: remoteConfirmed });

    expect(controller.getState()).toMatchObject({
      confirmed: remoteConfirmed,
      draft: null,
      brothersInput: '42',
      sistersInput: '48',
      hasUnconfirmedDraft: false,
    });

    controller.stop();
  });
});
