import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { attendanceRepository } from '../api';

export const attendanceQueryKey = (meetingId: string | undefined) =>
  ['attendance', meetingId] as const;

export function useAttendance(meetingId: string | undefined) {
  return useQuery({
    queryKey: attendanceQueryKey(meetingId),
    queryFn: () =>
      meetingId
        ? attendanceRepository.getForMeeting(meetingId)
        : Promise.resolve(undefined),
    enabled: Boolean(meetingId),
  });
}

export function useSaveAttendance(meetingId: string | undefined) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (presentSaintIds: string[]) => {
      if (!meetingId) {
        throw new Error('A meeting is required to record attendance.');
      }

      return attendanceRepository.save(meetingId, presentSaintIds);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: attendanceQueryKey(meetingId),
      });
      void queryClient.invalidateQueries({ queryKey: ['meetings'] });
    },
  });
}
