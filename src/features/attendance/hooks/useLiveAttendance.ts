import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { attendanceRepository, type AttendanceRepository } from '../api';
import {
  createAmplifyAttendanceSubscriptionSource,
  createLiveAttendanceController,
  type AttendanceSubscriptionSource,
  type LiveAttendanceController,
  type LiveAttendanceState,
} from '../sync/realtimeSync';
import { attendanceQueryKey } from './useAttendance';

export type UseLiveAttendanceOptions = {
  repository?: AttendanceRepository;
  subscriptions?: AttendanceSubscriptionSource;
  resyncIntervalMs?: number;
};

const EMPTY_STATE: LiveAttendanceState = {
  serverPresentIds: new Set<string>(),
  effectivePresentIds: new Set<string>(),
  outbox: {},
  inFlightSaintIds: new Set<string>(),
  failedSaintIds: new Set<string>(),
  unsavedCount: 0,
  isSyncing: false,
  isLoading: true,
  hasLoadedOnce: false,
  loadError: null,
  lastSyncError: null,
};

export function useLiveAttendance(
  meetingId: string | undefined,
  options: UseLiveAttendanceOptions = {},
) {
  const queryClient = useQueryClient();
  const repository = options.repository ?? attendanceRepository;
  const subscriptionsRef = useRef<AttendanceSubscriptionSource | undefined>(
    options.subscriptions,
  );
  const controllerRef = useRef<LiveAttendanceController | null>(null);
  const [state, setState] = useState<LiveAttendanceState>(EMPTY_STATE);
  const prevUnsavedRef = useRef<number>(0);

  useEffect(() => {
    if (!meetingId) {
      setState(EMPTY_STATE);
      return;
    }

    const subscriptions =
      subscriptionsRef.current ?? createAmplifyAttendanceSubscriptionSource();

    const controller = createLiveAttendanceController({
      meetingId,
      repository,
      subscriptions,
      resyncIntervalMs: options.resyncIntervalMs,
      onChange: (next) => {
        setState(next);
        if (prevUnsavedRef.current > 0 && next.unsavedCount === 0) {
          void queryClient.invalidateQueries({
            queryKey: attendanceQueryKey(meetingId),
          });
          void queryClient.invalidateQueries({ queryKey: ['meetings'] });
        }
        prevUnsavedRef.current = next.unsavedCount;
      },
    });

    controllerRef.current = controller;
    setState(controller.getState());
    controller.start();

    return () => {
      controller.stop();
      controllerRef.current = null;
      void queryClient.invalidateQueries({
        queryKey: attendanceQueryKey(meetingId),
      });
      void queryClient.invalidateQueries({ queryKey: ['meetings'] });
    };
  }, [meetingId, repository, options.resyncIntervalMs, queryClient]);

  const toggle = useCallback((saintId: string): boolean => {
    return controllerRef.current?.toggle(saintId) ?? false;
  }, []);

  const markPresent = useCallback((saintId: string): void => {
    controllerRef.current?.markPresent(saintId);
  }, []);

  const flush = useCallback((): void => {
    controllerRef.current?.flush();
  }, []);

  const refetch = useCallback(async (): Promise<void> => {
    await controllerRef.current?.refetch();
  }, []);

  return {
    ...state,
    toggle,
    markPresent,
    flush,
    refetch,
  };
}
