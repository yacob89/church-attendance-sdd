import { createAmplifyAttendanceStore } from './attendanceStore';
import { createAttendanceRepository } from './attendanceRepository';
import { createAmplifyHeadcountStore } from './headcountStore';
import { createHeadcountRepository } from './headcountRepository';

export type { AttendanceRepository } from './attendanceRepository';
export type { HeadcountRepository } from './headcountRepository';

export const attendanceRepository = createAttendanceRepository(
  createAmplifyAttendanceStore(),
);

export const headcountRepository = createHeadcountRepository(
  createAmplifyHeadcountStore(),
);
