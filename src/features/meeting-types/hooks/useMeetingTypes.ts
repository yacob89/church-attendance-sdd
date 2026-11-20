import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { meetingTypeRepository } from '../api';
import type { MeetingTypeInput } from '../domain/meetingType';

export const meetingTypesQueryKey = ['meeting-types'] as const;

export function useMeetingTypes() {
  return useQuery({
    queryKey: meetingTypesQueryKey,
    queryFn: () => meetingTypeRepository.list(),
  });
}

function useInvalidateMeetingTypes() {
  const queryClient = useQueryClient();

  return () =>
    queryClient.invalidateQueries({ queryKey: meetingTypesQueryKey });
}

export function useCreateMeetingType() {
  const invalidate = useInvalidateMeetingTypes();

  return useMutation({
    mutationFn: (input: MeetingTypeInput) => meetingTypeRepository.create(input),
    onSuccess: () => {
      void invalidate();
    },
  });
}

export function useUpdateMeetingType() {
  const invalidate = useInvalidateMeetingTypes();

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: MeetingTypeInput }) =>
      meetingTypeRepository.update(id, input),
    onSuccess: () => {
      void invalidate();
    },
  });
}

export function useRetireMeetingType() {
  const invalidate = useInvalidateMeetingTypes();

  return useMutation({
    mutationFn: (id: string) => meetingTypeRepository.retire(id),
    onSuccess: () => {
      void invalidate();
    },
  });
}

export function useReactivateMeetingType() {
  const invalidate = useInvalidateMeetingTypes();

  return useMutation({
    mutationFn: (id: string) => meetingTypeRepository.reactivate(id),
    onSuccess: () => {
      void invalidate();
    },
  });
}

export function useDeleteMeetingType() {
  const invalidate = useInvalidateMeetingTypes();

  return useMutation({
    mutationFn: (id: string) => meetingTypeRepository.remove(id),
    onSuccess: () => {
      void invalidate();
    },
  });
}
