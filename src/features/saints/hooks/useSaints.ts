import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { saintRepository, type SaintWriteInput } from '../api';

export const saintsQueryKey = ['saints'] as const;

export function useSaints() {
  return useQuery({
    queryKey: saintsQueryKey,
    queryFn: () => saintRepository.list(),
  });
}

export function useSaint(id: string | undefined) {
  return useQuery({
    queryKey: [...saintsQueryKey, id],
    queryFn: () => (id ? saintRepository.get(id) : Promise.resolve(undefined)),
    enabled: Boolean(id),
  });
}

function useInvalidateSaints() {
  const queryClient = useQueryClient();

  return () => queryClient.invalidateQueries({ queryKey: saintsQueryKey });
}

export function useCreateSaint() {
  const invalidate = useInvalidateSaints();

  return useMutation({
    mutationFn: (input: SaintWriteInput) => saintRepository.create(input),
    onSuccess: () => {
      void invalidate();
    },
  });
}

export function useUpdateSaint() {
  const invalidate = useInvalidateSaints();

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: SaintWriteInput }) =>
      saintRepository.update(id, input),
    onSuccess: () => {
      void invalidate();
    },
  });
}

export function useArchiveSaint() {
  const invalidate = useInvalidateSaints();

  return useMutation({
    mutationFn: (id: string) => saintRepository.archive(id),
    onSuccess: () => {
      void invalidate();
    },
  });
}

export function useRestoreSaint() {
  const invalidate = useInvalidateSaints();

  return useMutation({
    mutationFn: (id: string) => saintRepository.restore(id),
    onSuccess: () => {
      void invalidate();
    },
  });
}

export function useDeleteSaint() {
  const invalidate = useInvalidateSaints();

  return useMutation({
    mutationFn: (id: string) => saintRepository.remove(id),
    onSuccess: () => {
      void invalidate();
    },
  });
}
