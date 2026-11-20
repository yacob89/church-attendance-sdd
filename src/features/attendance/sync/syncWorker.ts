import type { AttendanceRepository } from '../api/attendanceRepository';
import {
  readOutbox,
  removeOutboxEntryIfMatching,
  setOutboxIntent,
  type AttendanceIntent,
  type OutboxMap,
  type StorageLike,
} from './outbox';

export type SyncWorkerSnapshot = {
  outbox: OutboxMap;
  inFlightSaintIds: ReadonlySet<string>;
  failedSaintIds: ReadonlySet<string>;
  isSyncing: boolean;
  lastError: string | null;
};

export type SyncWorkerOptions = {
  meetingId: string;
  repository: Pick<AttendanceRepository, 'mark' | 'unmark'>;
  storage?: StorageLike;
  maxConcurrency?: number;
  baseBackoffMs?: number;
  maxBackoffMs?: number;
  now?: () => number;
  onServerConfirmed?: (saintId: string, present: boolean) => void;
  onChange?: (snapshot: SyncWorkerSnapshot) => void;
};

export interface AttendanceSyncWorker {
  getSnapshot(): SyncWorkerSnapshot;
  setIntent(saintId: string, intent: AttendanceIntent): OutboxMap;
  flush(): void;
  start(): void;
  stop(): void;
}

const DEFAULT_MAX_CONCURRENCY = 4;
const DEFAULT_BASE_BACKOFF_MS = 1_000;
const DEFAULT_MAX_BACKOFF_MS = 30_000;

export function createAttendanceSyncWorker(
  options: SyncWorkerOptions,
): AttendanceSyncWorker {
  const {
    meetingId,
    repository,
    storage,
    maxConcurrency = DEFAULT_MAX_CONCURRENCY,
    baseBackoffMs = DEFAULT_BASE_BACKOFF_MS,
    maxBackoffMs = DEFAULT_MAX_BACKOFF_MS,
    now = () => Date.now(),
    onServerConfirmed,
    onChange,
  } = options;

  let outbox: OutboxMap = readOutbox(meetingId, storage);
  const inFlight = new Set<string>();
  const failed = new Set<string>();
  const attemptsBySaint = new Map<string, number>();
  const retryAtBySaint = new Map<string, number>();
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let lastError: string | null = null;
  let started = false;
  let stopped = false;

  function emit() {
    onChange?.(getSnapshot());
  }

  function getSnapshot(): SyncWorkerSnapshot {
    return {
      outbox: { ...outbox },
      inFlightSaintIds: new Set(inFlight),
      failedSaintIds: new Set(failed),
      isSyncing: inFlight.size > 0,
      lastError,
    };
  }

  function clearRetryTimer() {
    if (retryTimer !== undefined) {
      clearTimeout(retryTimer);
      retryTimer = undefined;
    }
  }

  function scheduleNextRetry() {
    clearRetryTimer();
    if (stopped) {
      return;
    }

    let earliest: number | undefined;
    for (const saintId of Object.keys(outbox)) {
      if (inFlight.has(saintId)) {
        continue;
      }

      const retryAt = retryAtBySaint.get(saintId);
      if (retryAt !== undefined && (earliest === undefined || retryAt < earliest)) {
        earliest = retryAt;
      }
    }

    if (earliest === undefined) {
      return;
    }

    const delay = Math.max(0, earliest - now());
    retryTimer = setTimeout(() => {
      retryTimer = undefined;
      drain();
    }, delay);
  }

  function drain() {
    if (stopped) {
      return;
    }

    const currentTime = now();
    const candidates = Object.entries(outbox)
      .filter(([saintId]) => {
        if (inFlight.has(saintId)) {
          return false;
        }
        const retryAt = retryAtBySaint.get(saintId);
        return retryAt === undefined || retryAt <= currentTime;
      })
      .sort(([, left], [, right]) => left.updatedAt - right.updatedAt);

    let dispatched = false;

    for (const [saintId, entry] of candidates) {
      if (inFlight.size >= maxConcurrency) {
        break;
      }

      dispatched = true;
      inFlight.add(saintId);
      retryAtBySaint.delete(saintId);
      void reconcileOne(saintId, entry.intent, entry.updatedAt);
    }

    if (dispatched) {
      emit();
    }

    scheduleNextRetry();
  }

  async function reconcileOne(
    saintId: string,
    intent: AttendanceIntent,
    updatedAt: number,
  ) {
    try {
      if (intent === 'present') {
        await repository.mark(meetingId, saintId);
      } else {
        await repository.unmark(meetingId, saintId);
      }

      if (stopped) {
        return;
      }

      onServerConfirmed?.(saintId, intent === 'present');
      failed.delete(saintId);
      attemptsBySaint.delete(saintId);
      retryAtBySaint.delete(saintId);

      const { entries } = removeOutboxEntryIfMatching(
        meetingId,
        saintId,
        intent,
        updatedAt,
        storage,
      );
      outbox = entries;

      if (failed.size === 0) {
        lastError = null;
      }
    } catch (error) {
      if (stopped) {
        return;
      }

      const attempts = (attemptsBySaint.get(saintId) ?? 0) + 1;
      attemptsBySaint.set(saintId, attempts);
      const backoff = Math.min(
        maxBackoffMs,
        baseBackoffMs * 2 ** (attempts - 1),
      );
      retryAtBySaint.set(saintId, now() + backoff);
      failed.add(saintId);
      lastError =
        error instanceof Error
          ? error.message
          : 'Could not save attendance change.';
    } finally {
      inFlight.delete(saintId);
      if (!stopped) {
        emit();
        drain();
      }
    }
  }

  function flushNow() {
    if (stopped) {
      return;
    }

    // Immediate trigger (online / visibilitychange / explicit flush) clears backoff waits.
    retryAtBySaint.clear();
    clearRetryTimer();
    outbox = readOutbox(meetingId, storage);
    drain();
  }

  function handleOnline() {
    flushNow();
  }

  function handleVisibilityChange() {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      flushNow();
    }
  }

  return {
    getSnapshot,

    setIntent(saintId, intent) {
      outbox = setOutboxIntent(meetingId, saintId, intent, {
        storage,
        now: now(),
      });
      // A fresh user tap retries immediately instead of waiting on prior backoff.
      failed.delete(saintId);
      attemptsBySaint.delete(saintId);
      retryAtBySaint.delete(saintId);
      emit();
      drain();
      return { ...outbox };
    },

    flush: flushNow,

    start() {
      if (started || stopped) {
        return;
      }
      started = true;

      if (typeof window !== 'undefined') {
        window.addEventListener('online', handleOnline);
      }
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', handleVisibilityChange);
      }

      outbox = readOutbox(meetingId, storage);
      emit();
      drain();
    },

    stop() {
      stopped = true;
      clearRetryTimer();
      if (started) {
        if (typeof window !== 'undefined') {
          window.removeEventListener('online', handleOnline);
        }
        if (typeof document !== 'undefined') {
          document.removeEventListener(
            'visibilitychange',
            handleVisibilityChange,
          );
        }
      }
    },
  };
}
