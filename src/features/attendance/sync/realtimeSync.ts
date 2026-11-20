import {
  CONNECTION_STATE_CHANGE,
  ConnectionState,
} from 'aws-amplify/data';
import { Hub } from 'aws-amplify/utils';
import { getDataClient } from '@/shared/data/client';
import type { AttendanceRepository } from '../api/attendanceRepository';
import {
  computeEffectivePresentIds,
  getUnsavedCount,
} from './effectiveState';
import { type OutboxMap, type StorageLike } from './outbox';
import {
  createAttendanceSyncWorker,
  type AttendanceSyncWorker,
  type SyncWorkerSnapshot,
} from './syncWorker';

export type AttendanceChangeEvent = {
  type: 'create' | 'delete';
  meetingId: string;
  saintId: string;
};

export type Unsubscribe = () => void;

export interface AttendanceSubscriptionSource {
  subscribe(
    meetingId: string,
    onEvent: (event: AttendanceChangeEvent) => void,
    onReconnect?: () => void,
    onError?: (error: unknown) => void,
  ): Unsubscribe;
}

export function createAmplifyAttendanceSubscriptionSource(
  client: ReturnType<typeof getDataClient> = getDataClient(),
): AttendanceSubscriptionSource {
  return {
    subscribe(meetingId, onEvent, onReconnect, onError) {
      const createSub = client.models.Attendance.onCreate({
        filter: { meetingId: { eq: meetingId } },
      }).subscribe({
        next: (data) => {
          if (data && data.meetingId === meetingId) {
            onEvent({
              type: 'create',
              meetingId: data.meetingId,
              saintId: data.saintId,
            });
          }
        },
        error: (error) => {
          onError?.(error);
        },
      });

      const deleteSub = client.models.Attendance.onDelete({
        filter: { meetingId: { eq: meetingId } },
      }).subscribe({
        next: (data) => {
          if (data && data.meetingId === meetingId) {
            onEvent({
              type: 'delete',
              meetingId: data.meetingId,
              saintId: data.saintId,
            });
          }
        },
        error: (error) => {
          onError?.(error);
        },
      });

      let priorState: ConnectionState | undefined;
      const stopHub = Hub.listen('api', (capsule) => {
        const payload = capsule.payload as {
          event?: string;
          data?: { connectionState?: ConnectionState };
        };
        if (payload.event !== CONNECTION_STATE_CHANGE) {
          return;
        }
        const nextState = payload.data?.connectionState;
        if (
          nextState === ConnectionState.Connected &&
          priorState !== undefined &&
          priorState !== ConnectionState.Connected
        ) {
          onReconnect?.();
        }
        priorState = nextState;
      });

      return () => {
        createSub.unsubscribe();
        deleteSub.unsubscribe();
        stopHub();
      };
    },
  };
}

export type LiveAttendanceState = {
  serverPresentIds: ReadonlySet<string>;
  effectivePresentIds: ReadonlySet<string>;
  outbox: OutboxMap;
  inFlightSaintIds: ReadonlySet<string>;
  failedSaintIds: ReadonlySet<string>;
  unsavedCount: number;
  isSyncing: boolean;
  isLoading: boolean;
  hasLoadedOnce: boolean;
  loadError: string | null;
  lastSyncError: string | null;
};

export type LiveAttendanceControllerOptions = {
  meetingId: string;
  repository: AttendanceRepository;
  subscriptions: AttendanceSubscriptionSource;
  storage?: StorageLike;
  resyncIntervalMs?: number;
  maxConcurrency?: number;
  baseBackoffMs?: number;
  maxBackoffMs?: number;
  now?: () => number;
  initialServerPresentIds?: Iterable<string>;
  onChange?: (state: LiveAttendanceState) => void;
};

export interface LiveAttendanceController {
  getState(): LiveAttendanceState;
  toggle(saintId: string): boolean;
  markPresent(saintId: string): void;
  unmarkPresent(saintId: string): void;
  refetch(): Promise<void>;
  flush(): void;
  start(): void;
  stop(): void;
}

const DEFAULT_RESYNC_INTERVAL_MS = 30_000;

export function createLiveAttendanceController(
  options: LiveAttendanceControllerOptions,
): LiveAttendanceController {
  const {
    meetingId,
    repository,
    subscriptions,
    storage,
    resyncIntervalMs = DEFAULT_RESYNC_INTERVAL_MS,
    maxConcurrency,
    baseBackoffMs,
    maxBackoffMs,
    now,
    initialServerPresentIds,
    onChange,
  } = options;

  let serverPresentIds = new Set<string>(initialServerPresentIds ?? []);
  let hasLoadedOnce = Boolean(initialServerPresentIds);
  let isLoading = !hasLoadedOnce;
  let loadError: string | null = null;
  let mutationEpoch = 0;
  let refetchInFlight = false;
  let refetchQueued = false;
  let unsubscribeRealtime: Unsubscribe | undefined;
  let intervalTimer: ReturnType<typeof setInterval> | undefined;
  let started = false;
  let stopped = false;

  const worker: AttendanceSyncWorker = createAttendanceSyncWorker({
    meetingId,
    repository,
    storage,
    maxConcurrency,
    baseBackoffMs,
    maxBackoffMs,
    now,
    onServerConfirmed: (saintId, present) => {
      mutationEpoch += 1;
      const next = new Set(serverPresentIds);
      if (present) {
        next.add(saintId);
      } else {
        next.delete(saintId);
      }
      serverPresentIds = next;
    },
    onChange: () => {
      emit();
    },
  });

  function buildState(workerSnapshot: SyncWorkerSnapshot = worker.getSnapshot()): LiveAttendanceState {
    const effectivePresentIds = computeEffectivePresentIds(
      serverPresentIds,
      workerSnapshot.outbox,
    );
    return {
      serverPresentIds: new Set(serverPresentIds),
      effectivePresentIds,
      outbox: workerSnapshot.outbox,
      inFlightSaintIds: workerSnapshot.inFlightSaintIds,
      failedSaintIds: workerSnapshot.failedSaintIds,
      unsavedCount: getUnsavedCount(workerSnapshot.outbox),
      isSyncing: workerSnapshot.isSyncing,
      isLoading,
      hasLoadedOnce,
      loadError,
      lastSyncError: workerSnapshot.lastError,
    };
  }

  function emit() {
    if (!stopped) {
      onChange?.(buildState());
    }
  }

  async function refetch(): Promise<void> {
    if (stopped) {
      return;
    }

    if (refetchInFlight) {
      refetchQueued = true;
      return;
    }

    refetchInFlight = true;
    if (!hasLoadedOnce) {
      isLoading = true;
      emit();
    }

    const startEpoch = mutationEpoch;
    try {
      const snapshot = await repository.getForMeeting(meetingId);
      if (stopped) {
        return;
      }

      if (mutationEpoch === startEpoch) {
        serverPresentIds = new Set(snapshot.presentSaintIds);
        hasLoadedOnce = true;
        isLoading = false;
        loadError = null;
        emit();
      } else {
        // Local or realtime mutations arrived while this fetch was in-flight;
        // re-fetch once more to avoid overwriting newer state with stale rows.
        refetchQueued = true;
      }
    } catch (error) {
      if (stopped) {
        return;
      }
      if (!hasLoadedOnce) {
        isLoading = false;
        loadError =
          error instanceof Error
            ? error.message
            : 'Could not load attendance.';
        emit();
      }
    } finally {
      refetchInFlight = false;
      if (!stopped && refetchQueued) {
        refetchQueued = false;
        void refetch();
      }
    }
  }

  function handleRealtimeEvent(event: AttendanceChangeEvent) {
    if (stopped || event.meetingId !== meetingId) {
      return;
    }

    mutationEpoch += 1;
    const next = new Set(serverPresentIds);
    if (event.type === 'create') {
      next.add(event.saintId);
    } else {
      next.delete(event.saintId);
    }
    serverPresentIds = next;
    emit();
  }

  function handleOnline() {
    worker.flush();
    void refetch();
  }

  function handleVisibilityChange() {
    if (
      typeof document !== 'undefined' &&
      document.visibilityState === 'visible'
    ) {
      worker.flush();
      void refetch();
    }
  }

  return {
    getState: () => buildState(),

    toggle(saintId) {
      const currentlyPresent = buildState().effectivePresentIds.has(saintId);
      const nextPresent = !currentlyPresent;
      worker.setIntent(saintId, nextPresent ? 'present' : 'absent');
      return nextPresent;
    },

    markPresent(saintId) {
      worker.setIntent(saintId, 'present');
    },

    unmarkPresent(saintId) {
      worker.setIntent(saintId, 'absent');
    },

    refetch,

    flush() {
      worker.flush();
    },

    start() {
      if (started || stopped) {
        return;
      }
      started = true;

      worker.start();
      unsubscribeRealtime = subscriptions.subscribe(
        meetingId,
        handleRealtimeEvent,
        () => {
          worker.flush();
          void refetch();
        },
      );

      if (typeof window !== 'undefined') {
        window.addEventListener('online', handleOnline);
      }
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', handleVisibilityChange);
      }

      if (resyncIntervalMs > 0) {
        intervalTimer = setInterval(() => {
          void refetch();
        }, resyncIntervalMs);
      }

      void refetch();
    },

    stop() {
      stopped = true;
      worker.stop();
      unsubscribeRealtime?.();
      unsubscribeRealtime = undefined;
      if (intervalTimer !== undefined) {
        clearInterval(intervalTimer);
        intervalTimer = undefined;
      }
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
