import { useQuery } from '@tanstack/react-query';
import { reportRepository } from '../api';

export const reportsQueryKey = ['reports'] as const;

export function useReports() {
  return useQuery({
    queryKey: reportsQueryKey,
    queryFn: () => reportRepository.load(),
    staleTime: 0,
    refetchOnMount: 'always',
  });
}
