import { createAmplifyAttendanceStore } from './attendanceStore';
import { createAttendanceRepository } from './attendanceRepository';

export type { AttendanceRepository } from './attendanceRepository';
export const attendanceRepository = createAttendanceRepository(
  createAmplifyAttendanceStore(),
);
