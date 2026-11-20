import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { meetingsQueryKey } from '@/features/meetings/hooks/useMeetings';
import { reportsQueryKey } from '@/features/reports/hooks/useReports';
import { headcountRepository } from '../api';
import type { HeadcountDraft, HeadcountRecord } from '../domain/headcount';
import {
  createAmplifyHeadcountSubscriptionSource,
  createLiveHeadcountController,
  type LiveHeadcountController,
  type LiveHeadcountState,
} from '../sync/headcountRealtime';

const EMPTY_STATE: LiveHeadcountState = {
  confirmed: null,
  draft: null,
  brothersInput: '',
  sistersInput: '',
  hasUnconfirmedDraft: false,
  isLoading: true,
  hasLoadedOnce: false,
  loadError: null,
  isConfirming: false,
  confirmError: null,
};

export type UseLiveHeadcountResult = LiveHeadcountState & {
  setField: (field: keyof HeadcountDraft, value: string) => void;
  confirm: () => Promise<HeadcountRecord>;
  refetch: () => Promise<void>;
};

export function useLiveHeadcount(
  meetingId: string | undefined,
): UseLiveHeadcountResult {
  const queryClient = useQueryClient();
  const controllerRef = useRef<LiveHeadcountController | null>(null);
  const [state, setState] = useState<LiveHeadcountState>(EMPTY_STATE);

  useEffect(() => {
    if (!meetingId) {
      controllerRef.current = null;
      setState(EMPTY_STATE);
      return;
    }

    const controller = createLiveHeadcountController({
      meetingId,
      repository: headcountRepository,
      subscriptions: createAmplifyHeadcountSubscriptionSource(),
      onChange: (nextState) => {
        setState(nextState);
      },
    });

    controllerRef.current = controller;
    setState(controller.getState());
    controller.start();

    return () => {
      controller.stop();
      if (controllerRef.current === controller) {
        controllerRef.current = null;
      }
      void queryClient.invalidateQueries({ queryKey: meetingsQueryKey });
      void queryClient.invalidateQueries({ queryKey: reportsQueryKey });
    };
  }, [meetingId, queryClient]);

  const setField = useCallback(
    (field: keyof HeadcountDraft, value: string) => {
      controllerRef.current?.setField(field, value);
    },
    [],
  );

  const confirm = useCallback(async () => {
    const controller = controllerRef.current;
    if (!controller) {
      throw new Error('Headcount session is not ready.');
    }
    const saved = await controller.confirm();
    void queryClient.invalidateQueries({ queryKey: meetingsQueryKey });
    void queryClient.invalidateQueries({ queryKey: reportsQueryKey });
    return saved;
  }, [queryClient]);

  const refetch = useCallback(async () => {
    await controllerRef.current?.refetch();
  }, []);

  return {
    ...state,
    setField,
    confirm,
    refetch,
  };
}
