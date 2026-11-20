import { CONNECTION_STATE_CHANGE, ConnectionState } from 'aws-amplify/data';
import { Hub } from 'aws-amplify/utils';
import { getDataClient } from '@/shared/data/client';
import type { HeadcountRepository } from '../api/headcountRepository';
import {
  headcountMatchesConfirmed,
  validateHeadcountDraft,
  type HeadcountDraft,
  type HeadcountRecord,
} from '../domain/headcount';
import {
  clearHeadcountDraft,
  readHeadcountDraft,
  writeHeadcountDraft,
} from './headcountDraft';
import type { StorageLike } from './outbox';
import type { Unsubscribe } from './realtimeSync';

export type HeadcountChangeEvent =
  | { type: 'upsert'; headcount: HeadcountRecord }
  | { type: 'delete'; meetingId: string };

export interface HeadcountSubscriptionSource {
  subscribe(
    meetingId: string,
    onEvent: (event: HeadcountChangeEvent) => void,
    onReconnect?: () => void,
    onError?: (error: unknown) => void,
  ): Unsubscribe;
}

function toHeadcountRecord(data: {
  meetingId: string;
  brothers: number;
  sisters: number;
  confirmedByName: string;
  confirmedAt: string;
}): HeadcountRecord {
  return {
    meetingId: data.meetingId,
    brothers: data.brothers,
    sisters: data.sisters,
    total: data.brothers + data.sisters,
    confirmedByName: data.confirmedByName,
    confirmedAt: data.confirmedAt,
  };
}

export function createAmplifyHeadcountSubscriptionSource(
  client: ReturnType<typeof getDataClient> = getDataClient(),
): HeadcountSubscriptionSource {
  return {
    subscribe(meetingId, onEvent, onReconnect, onError) {
      const filter = { meetingId: { eq: meetingId } };

      const createSub = client.models.MeetingHeadcount.onCreate({
        filter,
      }).subscribe({
        next: (data) => {
          if (data && data.meetingId === meetingId) {
            onEvent({ type: 'upsert', headcount: toHeadcountRecord(data) });
          }
        },
        error: (error) => {
          onError?.(error);
        },
      });

      const updateSub = client.models.MeetingHeadcount.onUpdate({
        filter,
      }).subscribe({
        next: (data) => {
          if (data && data.meetingId === meetingId) {
            onEvent({ type: 'upsert', headcount: toHeadcountRecord(data) });
          }
        },
        error: (error) => {
          onError?.(error);
        },
      });

      const deleteSub = client.models.MeetingHeadcount.onDelete({
        filter,
      }).subscribe({
        next: (data) => {
          if (data && data.meetingId === meetingId) {
            onEvent({ type: 'delete', meetingId: data.meetingId });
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
        updateSub.unsubscribe();
        deleteSub.unsubscribe();
        stopHub();
      };
    },
  };
}

export type LiveHeadcountState = {
  confirmed: HeadcountRecord | null;
  draft: HeadcountDraft | null;
  brothersInput: string;
  sistersInput: string;
  hasUnconfirmedDraft: boolean;
  isLoading: boolean;
  hasLoadedOnce: boolean;
  loadError: string | null;
  isConfirming: boolean;
  confirmError: string | null;
};

export type LiveHeadcountControllerOptions = {
  meetingId: string;
  repository: HeadcountRepository;
  subscriptions: HeadcountSubscriptionSource;
  storage?: StorageLike;
  resyncIntervalMs?: number;
  onChange?: (state: LiveHeadcountState) => void;
};

export interface LiveHeadcountController {
  getState(): LiveHeadcountState;
  setField(field: keyof HeadcountDraft, value: string): void;
  confirm(): Promise<HeadcountRecord>;
  refetch(): Promise<void>;
  start(): void;
  stop(): void;
}

const DEFAULT_RESYNC_INTERVAL_MS = 30_000;

export function createLiveHeadcountController(
  options: LiveHeadcountControllerOptions,
): LiveHeadcountController {
  const {
    meetingId,
    repository,
    subscriptions,
    storage,
    resyncIntervalMs = DEFAULT_RESYNC_INTERVAL_MS,
    onChange,
  } = options;

  let confirmed: HeadcountRecord | null = null;
  let draft: HeadcountDraft | null = readHeadcountDraft(meetingId, storage);
  let hasLoadedOnce = false;
  let isLoading = true;
  let loadError: string | null = null;
  let isConfirming = false;
  let confirmError: string | null = null;
  let mutationEpoch = 0;
  let refetchInFlight = false;
  let refetchQueued = false;
  let unsubscribeRealtime: Unsubscribe | undefined;
  let intervalTimer: ReturnType<typeof setInterval> | undefined;
  let started = false;
  let stopped = false;

  function currentInputs(): HeadcountDraft {
    if (draft) {
      return { ...draft };
    }
    if (confirmed) {
      return {
        brothers: String(confirmed.brothers),
        sisters: String(confirmed.sisters),
      };
    }
    return { brothers: '', sisters: '' };
  }

  function buildState(): LiveHeadcountState {
    const inputs = currentInputs();
    const matchesConfirmed = headcountMatchesConfirmed(inputs, confirmed);
    const hasUnconfirmedDraft =
      draft !== null && !matchesConfirmed;

    return {
      confirmed: confirmed ? { ...confirmed } : null,
      draft: draft ? { ...draft } : null,
      brothersInput: inputs.brothers,
      sistersInput: inputs.sisters,
      hasUnconfirmedDraft,
      isLoading,
      hasLoadedOnce,
      loadError,
      isConfirming,
      confirmError,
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
      const row = await repository.get(meetingId);
      if (stopped) {
        return;
      }

      if (mutationEpoch === startEpoch) {
        confirmed = row ?? null;
        hasLoadedOnce = true;
        isLoading = false;
        loadError = null;
        emit();
      } else {
        refetchQueued = true;
      }
    } catch (error) {
      if (stopped) {
        return;
      }
      if (!hasLoadedOnce) {
        isLoading = false;
        loadError =
          error instanceof Error ? error.message : 'Could not load headcount.';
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

  function handleRealtimeEvent(event: HeadcountChangeEvent) {
    if (stopped) {
      return;
    }

    if (event.type === 'upsert') {
      if (event.headcount.meetingId !== meetingId) {
        return;
      }
      mutationEpoch += 1;
      confirmed = { ...event.headcount };
      hasLoadedOnce = true;
      isLoading = false;
      loadError = null;
      emit();
      return;
    }

    if (event.meetingId !== meetingId) {
      return;
    }

    mutationEpoch += 1;
    confirmed = null;
    emit();
  }

  function handleOnline() {
    void refetch();
  }

  function handleVisibilityChange() {
    if (
      typeof document !== 'undefined' &&
      document.visibilityState === 'visible'
    ) {
      void refetch();
    }
  }

  return {
    getState: () => buildState(),

    setField(field, value) {
      const base = currentInputs();
      const next: HeadcountDraft = {
        ...base,
        [field]: value,
      };
      draft = next;
      confirmError = null;
      writeHeadcountDraft(meetingId, next, storage);
      emit();
    },

    async confirm() {
      const inputs = currentInputs();
      const validation = validateHeadcountDraft(inputs);
      if (
        !validation.valid ||
        validation.brothers === null ||
        validation.sisters === null
      ) {
        const message =
          validation.brothersError ??
          validation.sistersError ??
          'Enter valid non-negative whole numbers.';
        confirmError = message;
        emit();
        throw new Error(message);
      }

      isConfirming = true;
      confirmError = null;
      emit();

      try {
        const saved = await repository.confirm(meetingId, {
          brothers: validation.brothers,
          sisters: validation.sisters,
        });
        mutationEpoch += 1;
        confirmed = saved;
        draft = null;
        clearHeadcountDraft(meetingId, storage);
        hasLoadedOnce = true;
        isLoading = false;
        isConfirming = false;
        confirmError = null;
        emit();
        return saved;
      } catch (error) {
        isConfirming = false;
        confirmError =
          error instanceof Error
            ? error.message
            : 'Could not confirm headcount.';
        emit();
        throw error;
      }
    },

    refetch,

    start() {
      if (started || stopped) {
        return;
      }
      started = true;

      unsubscribeRealtime = subscriptions.subscribe(
        meetingId,
        handleRealtimeEvent,
        () => {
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
