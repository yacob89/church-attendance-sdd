import { useQuery } from '@tanstack/react-query';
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
