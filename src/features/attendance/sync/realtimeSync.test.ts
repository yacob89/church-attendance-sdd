import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttendanceRepository } from '../api/attendanceRepository';
import type { StorageLike } from './outbox';
import {
  createLiveAttendanceController,
  type AttendanceChangeEvent,
  type AttendanceSubscriptionSource,
} from './realtimeSync';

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

function createFakeSubscription() {
  let eventListener: ((event: AttendanceChangeEvent) => void) | undefined;
  let reconnectListener: (() => void) | undefined;
  let unsubscribed = false;

  const source: AttendanceSubscriptionSource = {
    subscribe(_meetingId, onEvent, onReconnect) {
      eventListener = onEvent;
      reconnectListener = onReconnect;
      return () => {
        unsubscribed = true;
      };
    },
  };

  return {
    source,
    emit(event: AttendanceChangeEvent) {
      eventListener?.(event);
    },
    reconnect() {
      reconnectListener?.();
    },
    isUnsubscribed: () => unsubscribed,
  };
}

describe('createLiveAttendanceController (realtime & resync)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('merges another operator create and delete events into effective state', async () => {
    const serverRows = new Set<string>(['saint-1']);
    const repository: AttendanceRepository = {
      getForMeeting: async (meetingId) => ({
        meetingId,
        presentSaintIds: [...serverRows],
        recorded: serverRows.size > 0,
      }),
      mark: async (_meetingId, saintId) => {
        serverRows.add(saintId);
      },
      unmark: async (_meetingId, saintId) => {
        serverRows.delete(saintId);
      },
    };
    const sub = createFakeSubscription();
    const controller = createLiveAttendanceController({
      meetingId: 'meeting-1',
      repository,
      subscriptions: sub.source,
      storage: createMemoryStorage(),
      resyncIntervalMs: 0,
    });

    controller.start();
    await vi.advanceTimersByTimeAsync(0);
    expect([...controller.getState().effectivePresentIds]).toEqual(['saint-1']);

    // Another operator marks saint-2
    sub.emit({ type: 'create', meetingId: 'meeting-1', saintId: 'saint-2' });
    expect([...controller.getState().effectivePresentIds].sort()).toEqual([
      'saint-1',
      'saint-2',
    ]);

    // Events for a different meeting are ignored
    sub.emit({ type: 'create', meetingId: 'meeting-other', saintId: 'saint-9' });
    expect(controller.getState().effectivePresentIds.has('saint-9')).toBe(false);

    // Another operator unmarks saint-1
    sub.emit({ type: 'delete', meetingId: 'meeting-1', saintId: 'saint-1' });
    expect([...controller.getState().effectivePresentIds]).toEqual(['saint-2']);

    controller.stop();
    expect(sub.isUnsubscribed()).toBe(true);
  });

  it('recovers missed events on reconnect, visibility change, and slow interval', async () => {
    const serverRows = new Set<string>(['saint-1']);
    const getForMeeting = vi.fn(async (meetingId: string) => ({
      meetingId,
      presentSaintIds: [...serverRows],
      recorded: serverRows.size > 0,
    }));

    const repository: AttendanceRepository = {
      getForMeeting,
      mark: async () => undefined,
      unmark: async () => undefined,
    };
    const sub = createFakeSubscription();
    const controller = createLiveAttendanceController({
      meetingId: 'meeting-1',
      repository,
      subscriptions: sub.source,
      storage: createMemoryStorage(),
      resyncIntervalMs: 30_000,
    });

    controller.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(getForMeeting).toHaveBeenCalledTimes(1);

    // Missed event #1: another operator marks saint-2 while websocket dropped
    serverRows.add('saint-2');
    sub.reconnect();
    await vi.advanceTimersByTimeAsync(0);
    expect(controller.getState().effectivePresentIds.has('saint-2')).toBe(true);

    // Missed event #2: device wakes up (visibilitychange -> visible)
    serverRows.add('saint-3');
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(0);
    expect(controller.getState().effectivePresentIds.has('saint-3')).toBe(true);

    // Missed event #3: slow periodic interval recovers saint-4
    serverRows.add('saint-4');
    await vi.advanceTimersByTimeAsync(30_000);
    expect(controller.getState().effectivePresentIds.has('saint-4')).toBe(true);

    // Missed event #4: window online recovers saint-5
    serverRows.add('saint-5');
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);
    expect(controller.getState().effectivePresentIds.has('saint-5')).toBe(true);

    controller.stop();
  });
});
