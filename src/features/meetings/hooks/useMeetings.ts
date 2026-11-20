import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { meetingRepository } from '../api';
import type { MeetingInput } from '../domain/meeting';

export const meetingsQueryKey = ['meetings'] as const;

export function useMeetings() {
  return useQuery({
    queryKey: meetingsQueryKey,
    queryFn: () => meetingRepository.list(),
  });
}

export function useMeeting(id: string | undefined) {
  return useQuery({
    queryKey: [...meetingsQueryKey, id],
    queryFn: () => (id ? meetingRepository.get(id) : Promise.resolve(undefined)),
    enabled: Boolean(id),
  });
}

function useInvalidateMeetings() {
  const queryClient = useQueryClient();

  return () => queryClient.invalidateQueries({ queryKey: meetingsQueryKey });
}

export function useCreateMeeting() {
  const invalidate = useInvalidateMeetings();

  return useMutation({
    mutationFn: (input: MeetingInput) => meetingRepository.create(input),
    onSuccess: () => {
      void invalidate();
    },
  });
}

export function useUpdateMeeting() {
  const invalidate = useInvalidateMeetings();

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: MeetingInput }) =>
      meetingRepository.update(id, input),
    onSuccess: () => {
      void invalidate();
    },
  });
}

export function useDeleteMeeting() {
  const invalidate = useInvalidateMeetings();

  return useMutation({
    mutationFn: (id: string) => meetingRepository.remove(id),
    onSuccess: () => {
      void invalidate();
    },
  });
}
