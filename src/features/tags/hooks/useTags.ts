import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { tagRepository } from '../api';
import type { TagInput } from '../domain/tag';

export const tagsQueryKey = ['tags'] as const;

export function useTags() {
  return useQuery({
    queryKey: tagsQueryKey,
    queryFn: () => tagRepository.list(),
  });
}

function useInvalidateTags() {
  const queryClient = useQueryClient();

  return () =>
    queryClient.invalidateQueries({ queryKey: tagsQueryKey });
}

export function useCreateTag() {
  const invalidate = useInvalidateTags();

  return useMutation({
    mutationFn: (input: TagInput) => tagRepository.create(input),
    onSuccess: () => {
      void invalidate();
    },
  });
}

export function useUpdateTag() {
  const invalidate = useInvalidateTags();

  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: TagInput }) =>
      tagRepository.update(id, input),
    onSuccess: () => {
      void invalidate();
    },
  });
}

export function useDeleteTag() {
  const invalidate = useInvalidateTags();

  return useMutation({
    mutationFn: (id: string) => tagRepository.remove(id),
    onSuccess: () => {
      void invalidate();
    },
  });
}
